import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";
import { isSafeProductImagePath } from "../utils/productImageUpload.js";

const Product = sequelize.define(
  "Product",
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
        len: [3, 150],
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        len: [0, 500],
      },
    },
    price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        min: 0,
      },
    },
    stock: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
      },
    },
    categoryId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      field: "category_id",
    },
    imageUrl: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "image_url",
      validate: {
        isValidImageUrl(value) {
          if (!value) {
            return;
          }

          if (isSafeProductImagePath(value)) {
            return;
          }

          try {
            const parsed = new URL(value);
            if (!["http:", "https:"].includes(parsed.protocol)) {
              throw new Error("invalid image URL");
            }
          } catch {
            throw new Error("invalid image URL");
          }
        },
      },
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
  },
  {
    tableName: "products",
    underscored: true,
    timestamps: true,

    defaultScope: {
      where: {
        isActive: true,
      },
    },

    scopes: {
      admin: {},
    },

    indexes: [
      {
        fields: ["category_id"],
      },
      {
        fields: ["is_active"],
      },
    ],
  },
);

export default Product;
