import { Op } from "sequelize";
import {
  sequelize,
  Order,
  OrderItem,
  Payment,
  Product,
  User,
} from "../models/index.js";
import { clearCart, getCartItemsForCheckout } from "./cartService.js";

const ALLOWED_ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "ready",
  "completed",
  "cancelled",
];

const STATUS_TRANSITIONS = {
  pending: ["cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["ready", "cancelled"],
  ready: ["completed"],
};

const orderInclude = [
  {
    model: User,
    as: "user",
    attributes: ["id", "name", "email", "role"],
  },
  {
    model: OrderItem,
    as: "items",
    attributes: ["id", "productId", "productName", "price", "quantity"],
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "name", "imageUrl"],
      },
    ],
  },
  {
    model: Payment,
    as: "payments",
    attributes: ["id", "method", "transactionId", "amount", "status", "paymentDate", "createdAt"],
  },
];

const generateInvoiceCode = () => {
  const now = new Date();
  const stamp = now
    .toISOString()
    .replace(/[\-:TZ.]/g, "")
    .slice(0, 14);
  const random = Math.floor(Math.random() * 9000 + 1000);
  return `INV-${stamp}-${random}`;
};

const decrementProductStock = async (productId, quantity, transaction) => {
  const decrementResult = await Product.decrement("stock", {
    by: quantity,
    where: {
      id: productId,
      stock: {
        [Op.gte]: quantity,
      },
    },
    transaction,
  });

  const affectedCount = Array.isArray(decrementResult) && typeof decrementResult[1] === "number"
    ? decrementResult[1]
    : null;

  if (affectedCount === 0) {
    throw new Error("insufficient stock");
  }
};

export const createOrderFromCart = async (userId, { orderType, notes }) => {
  if (!["dine-in", "takeaway"].includes(orderType)) {
    throw new Error("order_type must be dine-in or takeaway");
  }

  const transaction = await sequelize.transaction();

  try {
    const { items } = await getCartItemsForCheckout(userId, transaction);

    if (!items.length) {
      throw new Error("cart is empty");
    }

    let subtotal = 0;

    for (const item of items) {
      if (!item.product || !item.product.isActive) {
        throw new Error("cart contains unavailable product");
      }

      if (item.quantity > item.product.stock) {
        throw new Error(`insufficient stock for product: ${item.product.name}`);
      }

      subtotal += Number(item.product.price) * item.quantity;
    }

    const tax = Math.round(subtotal * 0.11);
    const adminFee = 5000;
    const totalPrice = subtotal + tax + adminFee;

    const order = await Order.create(
      {
        invoiceCode: generateInvoiceCode(),
        userId,
        totalPrice,
        status: "pending",
        paymentStatus: "unpaid",
        orderType,
        notes: notes ? String(notes).trim() : null,
      },
      { transaction },
    );

    await OrderItem.bulkCreate(
      items.map((item) => ({
        orderId: order.id,
        productId: item.productId,
        productName: item.product.name,
        price: item.product.price,
        quantity: item.quantity,
      })),
      { transaction },
    );

    for (const item of items) {
      await decrementProductStock(item.productId, item.quantity, transaction);
    }

    await clearCart(userId, transaction);

    await transaction.commit();
    return getOrderById(order.id, { id: userId, role: "customer" });
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

export const getOrderById = async (orderId, user) => {
  const order = await Order.findByPk(Number(orderId), {
    include: orderInclude,
    order: [[{ model: Payment, as: "payments" }, "createdAt", "DESC"]],
  });

  if (!order) {
    throw new Error("order not found");
  }

  if (user.role === "customer" && order.userId !== user.id) {
    throw new Error("forbidden");
  }

  return order;
};

export const listOrders = async (user, { status } = {}) => {
  const where = {};

  if (status && status !== "all") {
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      throw new Error("invalid order status");
    }
    where.status = status;
  }

  if (user.role === "customer") {
    where.userId = user.id;
  }

 if (user.role === "staff" && (!status || status === "all")) {
   where.status = {
     [Op.in]: ["pending", "paid", "processing", "ready"],
   };
 }

  return Order.findAll({
    where,
    include: orderInclude,
    order: [["createdAt", "DESC"]],
  });
};

export const updateOrderStatus = async (orderId, nextStatus, actorRole) => {
  if (!["staff", "admin"].includes(actorRole)) {
    throw new Error("forbidden");
  }

  const order = await Order.findByPk(Number(orderId));
  if (!order) {
    throw new Error("order not found");
  }

  if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
    throw new Error("invalid order status");
  }

  const allowed = STATUS_TRANSITIONS[order.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`invalid status transition from ${order.status} to ${nextStatus}`);
  }

  if (nextStatus === "cancelled" && order.paymentStatus === "paid") {
    throw new Error("paid order cannot be cancelled");
  }

  if (nextStatus === "processing" && order.paymentStatus !== "paid") {
    throw new Error("order must be paid before processing");
  }

  order.status = nextStatus;
  await order.save();

  return getOrderById(order.id, { id: order.userId, role: "admin" });
};

export const updateOrderPaymentState = async (order, { paymentStatus, orderStatus }, transaction) => {
  order.paymentStatus = paymentStatus;

  if (orderStatus) {
    order.status = orderStatus;
  }

  await order.save({ transaction });
  return order;
};
