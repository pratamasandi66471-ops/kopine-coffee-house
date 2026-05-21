import dotenv from "dotenv";
import sequelize from "../config/db.js";

dotenv.config();

const requiredTables = {
  orders: {
    columns: {
      user_id: { allowNull: false },
      status: {},
      payment_status: {},
    },
    indexes: ["idx_orders_user_id", "idx_orders_status", "idx_orders_payment_status", "idx_orders_created_at"],
  },
  payments: {
    columns: {
      order_id: { allowNull: false },
      transaction_id: { allowNull: true },
    },
    indexes: ["idx_payments_order_id", "idx_payments_status", "idx_payments_created_at", "uq_payments_transaction_id"],
  },
  cart_items: {
    columns: {
      cart_id: { allowNull: false },
      product_id: { allowNull: false },
    },
    indexes: ["uq_cart_items_cart_product"],
  },
  order_items: {
    columns: {
      order_id: { allowNull: false },
      product_id: { allowNull: false },
    },
    indexes: ["idx_order_items_order_id", "idx_order_items_product_id"],
  },
};

const run = async () => {
  const qi = sequelize.getQueryInterface();
  const issues = [];

  try {
    await sequelize.authenticate();
    console.log("[preflight] DB connection OK");

    for (const [table, spec] of Object.entries(requiredTables)) {
      let description;

      try {
        description = await qi.describeTable(table);
      } catch (error) {
        issues.push(`missing table: ${table}`);
        continue;
      }

      for (const [columnName, columnSpec] of Object.entries(spec.columns)) {
        const column = description[columnName];

        if (!column) {
          issues.push(`missing column: ${table}.${columnName}`);
          continue;
        }

        if (columnSpec.allowNull !== undefined && column.allowNull !== columnSpec.allowNull) {
          issues.push(
            `column nullability mismatch: ${table}.${columnName} expected allowNull=${columnSpec.allowNull}, actual=${column.allowNull}`,
          );
        }
      }

      const indexes = await qi.showIndex(table);
      const names = new Set(indexes.map((index) => index.name));

      for (const requiredIndexName of spec.indexes) {
        if (!names.has(requiredIndexName)) {
          issues.push(`missing index: ${requiredIndexName} on ${table}`);
        }
      }
    }

    if (issues.length) {
      console.log("[preflight] FAILED");
      issues.forEach((issue) => console.log(` - ${issue}`));
      process.exitCode = 1;
      return;
    }

    console.log("[preflight] PASSED");
  } catch (error) {
    console.error("[preflight] error", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
};

run();
