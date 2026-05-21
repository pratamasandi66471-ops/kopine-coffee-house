import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Order = sequelize.define(
  "Order",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    invoiceCode: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      field: "invoice_code",
    },
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "user_id",
    },
    totalPrice: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      field: "total_price",
    },
    status: {
      type: DataTypes.ENUM("pending", "paid", "processing", "ready", "completed", "cancelled"),
      allowNull: false,
      defaultValue: "pending",
    },
    paymentStatus: {
      type: DataTypes.ENUM("unpaid", "paid", "failed"),
      allowNull: false,
      defaultValue: "unpaid",
      field: "payment_status",
    },
    orderType: {
      type: DataTypes.ENUM("dine-in", "takeaway"),
      allowNull: false,
      field: "order_type",
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "orders",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["user_id"] },
      { fields: ["status"] },
      { fields: ["payment_status"] },
      { fields: ["created_at"] },
    ],
  },
);

export default Order;
