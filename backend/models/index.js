import { Sequelize } from "sequelize";
import sequelize from "../config/db.js";
import User from "./user.js";
import Category from "./category.js";
import Product from "./product.js";
import Cart from "./cart.js";
import CartItem from "./cartItem.js";
import Order from "./order.js";
import OrderItem from "./orderItem.js";
import Payment from "./payment.js";

User.hasOne(Cart, {
  as: "cart",
  foreignKey: "userId",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Cart.belongsTo(User, {
  as: "user",
  foreignKey: "userId",
});

Category.hasMany(Product, {
  as: "products",
  foreignKey: "categoryId",
  onDelete: "SET NULL",
  onUpdate: "CASCADE",
});
Product.belongsTo(Category, {
  as: "category",
  foreignKey: "categoryId",
});

Cart.hasMany(CartItem, {
  as: "items",
  foreignKey: "cartId",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
CartItem.belongsTo(Cart, {
  as: "cart",
  foreignKey: "cartId",
});

Product.hasMany(CartItem, {
  as: "cartItems",
  foreignKey: "productId",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
CartItem.belongsTo(Product, {
  as: "product",
  foreignKey: "productId",
});

User.hasMany(Order, {
  as: "orders",
  foreignKey: "userId",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});
Order.belongsTo(User, {
  as: "user",
  foreignKey: "userId",
});

Order.hasMany(OrderItem, {
  as: "items",
  foreignKey: "orderId",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
OrderItem.belongsTo(Order, {
  as: "order",
  foreignKey: "orderId",
});

Product.hasMany(OrderItem, {
  as: "orderItems",
  foreignKey: "productId",
  onDelete: "RESTRICT",
  onUpdate: "CASCADE",
});
OrderItem.belongsTo(Product, {
  as: "product",
  foreignKey: "productId",
});

Order.hasMany(Payment, {
  as: "payments",
  foreignKey: "orderId",
  onDelete: "CASCADE",
  onUpdate: "CASCADE",
});
Payment.belongsTo(Order, {
  as: "order",
  foreignKey: "orderId",
});

export {
  sequelize,
  Sequelize,
  User,
  Category,
  Product,
  Cart,
  CartItem,
  Order,
  OrderItem,
  Payment,
};
