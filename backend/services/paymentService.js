import { Op } from "sequelize";
import { sequelize, Order, Payment } from "../models/index.js";
import { isMidtransEnabled, snap } from "../config/midtrans.js";
import { updateOrderPaymentState } from "./orderService.js";

const ALLOWED_PAYMENT_METHODS = ["cash", "qris_manual", "midtrans"];
const MANUAL_PAYMENT_METHODS = ["cash", "qris_manual"];

const normalizePaymentMethod = (method) => {
  const normalized = String(method || "")
    .trim()
    .toLowerCase();

  if (normalized === "qris") {
    return "qris_manual";
  }

  return normalized;
};

const getPublicPaymentMethod = (method) => {
  if (method === "qris_manual") {
    return "qris";
  }

  return method;
};

export const confirmManualPayment = async (orderId) => {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findByPk(Number(orderId), {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!order) {
      throw new Error("order not found");
    }

    if (order.paymentStatus === "paid") {
      throw new Error("order already paid");
    }

    const payment = await Payment.findOne({
      where: {
        orderId: order.id,
        method: {
          [Op.in]: MANUAL_PAYMENT_METHODS,
        },
        status: "pending",
      },
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!payment) {
      throw new Error("manual payment not found");
    }

    const latestMethod = normalizePaymentMethod(payment.method);

    if (!MANUAL_PAYMENT_METHODS.includes(latestMethod)) {
      throw new Error(
        "manual payment confirmation only supports cash or qris_manual",
      );
    }

    payment.status = "success";
    payment.paymentDate = new Date();
    await payment.save({ transaction });

    order.status = "paid";
    order.paymentStatus = "paid";
    await order.save({ transaction });

    return order;
  });
};

export const confirmCashPayment = confirmManualPayment;

const mapTransactionToStatus = (transactionStatus, fraudStatus) => {
  if (transactionStatus === "capture") {
    return fraudStatus === "challenge" ? "pending" : "success";
  }

  if (transactionStatus === "settlement") {
    return "success";
  }

  if (transactionStatus === "pending") {
    return "pending";
  }

  if (
    [
      "deny",
      "cancel",
      "expire",
      "failure",
      "refund",
      "partial_refund",
    ].includes(transactionStatus)
  ) {
    return "failed";
  }

  return "failed";
};

const mapPaymentToOrder = (
  paymentStatus,
  currentOrderStatus,
  currentPaymentStatus,
) => {
  if (currentPaymentStatus === "paid" && paymentStatus !== "success") {
    return {
      paymentStatus: "paid",
      orderStatus: currentOrderStatus,
    };
  }

  if (paymentStatus === "success") {
    return {
      paymentStatus: "paid",
      orderStatus:
        currentOrderStatus === "pending" ? "paid" : currentOrderStatus,
    };
  }

  if (paymentStatus === "failed") {
    return {
      paymentStatus: "failed",
      orderStatus: currentOrderStatus,
    };
  }

  return {
    paymentStatus: "unpaid",
    orderStatus: currentOrderStatus,
  };
};

const findOrderForPayment = async (orderId, user, transaction) => {
  const order = await Order.findByPk(Number(orderId), {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });

  if (!order) {
    throw new Error("order not found");
  }

  if (user.role === "customer" && order.userId !== user.id) {
    throw new Error("forbidden");
  }

  return order;
};

export const createPayment = async (
  user,
  { orderId, method, transactionId },
) => {
  if (!orderId || !method) {
    throw new Error("orderId and method are required");
  }

  const normalizedMethod = normalizePaymentMethod(method);

  if (!ALLOWED_PAYMENT_METHODS.includes(normalizedMethod)) {
    throw new Error("invalid payment method");
  }

  return sequelize.transaction(async (transaction) => {
    const order = await findOrderForPayment(orderId, user, transaction);

    if (order.paymentStatus === "paid") {
      throw new Error("order already paid");
    }

    if (normalizedMethod === "midtrans" && !isMidtransEnabled) {
      throw new Error("midtrans is not enabled");
    }

    /*
      Penting:
      Hapus semua payment pending lain untuk order ini.

      Alasan:
      Kalau user awalnya memilih Midtrans, lalu balik dan memilih Cash,
      database bisa punya dua payment pending:
      - midtrans
      - cash

      Akibatnya staff detail bisa membaca method yang salah.
    */
    await Payment.destroy({
      where: {
        orderId: order.id,
        status: "pending",
        method: {
          [Op.ne]: normalizedMethod,
        },
      },
      transaction,
    });

    let payment = await Payment.findOne({
      where: {
        orderId: order.id,
        method: normalizedMethod,
        status: "pending",
      },
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!payment) {
      payment = await Payment.create(
        {
          orderId: order.id,
          method: normalizedMethod,
          transactionId: transactionId ? String(transactionId).trim() : null,
          amount: order.totalPrice,
          status: "pending",
          paymentDate: null,
        },
        { transaction },
      );
    } else {
      payment.amount = order.totalPrice;
      payment.transactionId = transactionId
        ? String(transactionId).trim()
        : payment.transactionId;

      await payment.save({ transaction });
    }

    let gateway = null;

    if (normalizedMethod === "midtrans") {
      gateway = await snap.createTransaction({
        transaction_details: {
          order_id: order.invoiceCode,
          gross_amount: Number(order.totalPrice),
        },
        customer_details: {
          first_name: user.name,
          email: user.email,
        },
        callbacks: {
          finish: `${process.env.APP_URL}/order-success?orderId=${order.id}`,
        },
      });
    }

    return {
      payment: {
        id: payment.id,
        orderId: payment.orderId,
        method: getPublicPaymentMethod(payment.method),
        status: payment.status,
        amount: payment.amount,
        transactionId: payment.transactionId,
      },
      gateway,
    };
  });
};

export const handlePaymentWebhook = async (payload) => {
  const orderIdentifier = String(
    payload.order_id || payload.orderId || "",
  ).trim();
  const transactionStatus = String(payload.transaction_status || "").trim();
  const fraudStatus = String(payload.fraud_status || "").trim();
  const transactionId = payload.transaction_id
    ? String(payload.transaction_id).trim()
    : null;

  if (!orderIdentifier || !transactionStatus) {
    throw new Error("order_id and transaction_status are required");
  }

  return sequelize.transaction(async (transaction) => {
    const order = orderIdentifier.startsWith("INV-")
      ? await Order.findOne({
          where: { invoiceCode: orderIdentifier },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
      : await Order.findByPk(Number(orderIdentifier), {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

    if (!order) {
      throw new Error("order not found");
    }

    const paymentStatus = mapTransactionToStatus(
      transactionStatus,
      fraudStatus,
    );

    let payment = null;

    if (transactionId) {
      payment = await Payment.findOne({
        where: { transactionId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!payment) {
      payment = await Payment.findOne({
        where: {
          orderId: order.id,
          method: "midtrans",
        },
        order: [
          ["createdAt", "DESC"],
          ["id", "DESC"],
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!payment) {
      payment = await Payment.create(
        {
          orderId: order.id,
          method: "midtrans",
          transactionId,
          amount: order.totalPrice,
          status: paymentStatus,
          paymentDate: paymentStatus === "success" ? new Date() : null,
        },
        { transaction },
      );
    } else {
      const currentStatus = String(payment.status || "").toLowerCase();
      const shouldKeepSuccess =
        currentStatus === "success" && paymentStatus !== "success";

      payment.status = shouldKeepSuccess ? "success" : paymentStatus;
      payment.method = "midtrans";
      payment.transactionId = transactionId || payment.transactionId;
      payment.amount = order.totalPrice;

      if (payment.status === "success" && !payment.paymentDate) {
        payment.paymentDate = new Date();
      }

      await payment.save({ transaction });
    }

    const orderState = mapPaymentToOrder(
      payment.status,
      order.status,
      order.paymentStatus,
    );

    await updateOrderPaymentState(order, orderState, transaction);

    return { order, payment };
  });
};
