import { Cart, CartItem, Product } from "../models/index.js";

const sanitizeQuantity = (quantity) => {
  const value = Number.parseInt(quantity, 10);
  if (Number.isNaN(value) || value <= 0) {
    throw new Error("quantity must be greater than zero");
  }
  return value;
};

const cartInclude = [
  {
    model: CartItem,
    as: "items",
    include: [
      {
        model: Product,
        as: "product",
        attributes: ["id", "name", "price", "stock", "imageUrl", "isActive"],
      },
    ],
  },
];

export const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ where: { userId } });
  if (!cart) {
    cart = await Cart.create({ userId });
  }
  return cart;
};

export const getCartByUser = async (userId) => {
  const cart = await getOrCreateCart(userId);
  const detailed = await Cart.findByPk(cart.id, {
    include: cartInclude,
    order: [[{ model: CartItem, as: "items" }, "createdAt", "ASC"]],
  });

  const items = detailed?.items || [];

  const subtotal = items.reduce((acc, item) => {
    if (!item.product) return acc;
    return acc + Number(item.product.price) * item.quantity;
  }, 0);

  return {
    ...detailed.toJSON(),
    subtotal,
  };
};

export const addToCart = async (userId, { productId, quantity }) => {
  const qty = sanitizeQuantity(quantity);
  const product = await Product.scope("defaultScope").findByPk(Number(productId));

  if (!product || !product.isActive) {
    throw new Error("product not available");
  }

  const cart = await getOrCreateCart(userId);
  const existingItem = await CartItem.findOne({
    where: {
      cartId: cart.id,
      productId: product.id,
    },
  });

  const nextQuantity = existingItem ? existingItem.quantity + qty : qty;

  if (nextQuantity > product.stock) {
    throw new Error("quantity exceeds stock");
  }

  if (existingItem) {
    existingItem.quantity = nextQuantity;
    await existingItem.save();
  } else {
    await CartItem.create({
      cartId: cart.id,
      productId: product.id,
      quantity: qty,
    });
  }

  return getCartByUser(userId);
};

export const updateCartItem = async (userId, itemId, { quantity }) => {
  const qty = sanitizeQuantity(quantity);
  const cart = await getOrCreateCart(userId);
  const item = await CartItem.findOne({
    where: {
      id: Number(itemId),
      cartId: cart.id,
    },
    include: [{ model: Product, as: "product" }],
  });

  if (!item) {
    throw new Error("cart item not found");
  }

  if (qty > item.product.stock) {
    throw new Error("quantity exceeds stock");
  }

  item.quantity = qty;
  await item.save();

  return getCartByUser(userId);
};

export const removeCartItem = async (userId, itemId) => {
  const cart = await getOrCreateCart(userId);

  const deleted = await CartItem.destroy({
    where: {
      id: Number(itemId),
      cartId: cart.id,
    },
  });

  if (!deleted) {
    throw new Error("cart item not found");
  }

  return getCartByUser(userId);
};

export const clearCart = async (userId, transaction) => {
  const cart = await getOrCreateCart(userId);
  await CartItem.destroy({ where: { cartId: cart.id }, transaction });
  if (!cart) return;
};

export const getCartItemsForCheckout = async (userId, transaction) => {
  const cart = await getOrCreateCart(userId);
  const items = await CartItem.findAll({
    where: { cartId: cart.id },
    include: [
      {
        model: Product,
        as: "product",
        lock: transaction.LOCK.UPDATE,
      },
    ],
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });

  return { cart, items };
};
