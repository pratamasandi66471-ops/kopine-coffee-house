import express from "express";
import multer from "multer";
import { Op } from "sequelize";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { allowRoles } from "../../middleware/roleMiddleware.js";
import { validateRequest } from "../../middleware/requestValidator.js";
import { upload } from "../../middleware/uploadMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { renderAdmin } from "../../utils/renderAdmin.js";
import { User, Category, Product, Order, OrderItem, Payment, sequelize } from "../../models/index.js";
import * as productService from "../../services/productService.js";
import * as categoryService from "../../services/categoryService.js";
import {
  PRODUCT_IMAGE_WEB_PREFIX,
  deleteUploadedFile,
  isSafeProductImagePath,
} from "../../utils/productImageUpload.js";
import { getOrderById, listOrders } from "../../services/orderService.js";
import {
  categorySchema,
  idParamSchema,
  productCreateSchema,
  productUpdateSchema,
  statusQuerySchema,
  userRoleSchema,
} from "../../validators/requestSchemas.js";

const router = express.Router();

const REPORT_PAID_ORDER_STATUSES = ["paid", "processing", "ready", "completed"];
const REPORT_ORDER_STATUSES = ["pending", "paid", "processing", "ready", "completed", "cancelled"];
const REPORT_PAYMENT_METHODS = ["cash", "qris_manual", "midtrans"];
const DASHBOARD_PENDING_SUMMARY_STATUSES = ["pending", "paid", "processing"];

const adminPageAssets = {
  dashboardHead: '<link rel="stylesheet" href="/css/pages/admin/dashboard.css">',
  dashboardScripts: [
    '<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>',
    '<script src="/js/admin/dashboard.js" defer></script>',
  ].join("\n"),
  reportsHead: '<link rel="stylesheet" href="/css/pages/admin/reports.css">',
  reportsScripts: [
    '<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>',
    '<script src="/js/admin/reports.js" defer></script>',
  ].join("\n"),
};

const DASHBOARD_DAY_LABEL_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
});

const toDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseReportMonthYear = (query) => {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const parsedMonth = Number.parseInt(query.month, 10);
  const parsedYear = Number.parseInt(query.year, 10);

  const month = Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
    ? parsedMonth
    : currentMonth;

  const year = Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
    ? parsedYear
    : currentYear;

  return { month, year };
};

const redirectWithMessage = (res, path, { success, error }) => {
  const params = new URLSearchParams();

  if (success) params.set("success", success);
  if (error) params.set("error", error);

  const query = params.toString();
  return res.redirect(query ? `${path}?${query}` : path);
};

const getUploadErrorMessage = (error) => {
  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    return "Ukuran gambar maksimal 2MB.";
  }

  if (error?.code === "INVALID_IMAGE_TYPE") {
    return "Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.";
  }

  return "Upload gambar gagal. Silakan coba lagi.";
};

const resolveProductFormPath = (req) => {
  if (req.params?.id) {
    return `/admin/products/edit/${req.params.id}`;
  }

  return "/admin/products/create";
};

const uploadProductImage = (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) {
      return redirectWithMessage(res, resolveProductFormPath(req), {
        error: getUploadErrorMessage(error),
      });
    }

    if (req.file?.filename) {
      req.body.imageUrl = `${PRODUCT_IMAGE_WEB_PREFIX}${req.file.filename}`;
    }

    return next();
  });
};

router.use(authMiddleware, allowRoles("admin"));

router.get(
  "/dashboard",
  asyncHandler(async (_req, res) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const sevenDaysStart = new Date(todayStart);
    sevenDaysStart.setDate(sevenDaysStart.getDate() - 6);

    const sevenDaysWhere = {
      createdAt: {
        [Op.gte]: sevenDaysStart,
        [Op.lt]: tomorrowStart,
      },
    };

    const [totalOrders, ordersToday, pendingOrders, totalRevenueRaw, recentOrders, pendingSummaryRows, paidOrders7d, orders7dTotal, orders7dPaidCount, orders7dCompletedCount, revenue7dPaidRaw] = await Promise.all([
      Order.count(),
      Order.count({
        where: {
          createdAt: {
            [Op.gte]: todayStart,
            [Op.lt]: tomorrowStart,
          },
        },
      }),
      Order.count({
        where: {
          status: "pending",
        },
      }),
      Order.sum("totalPrice", {
        where: {
          paymentStatus: "paid",
        },
      }),
      Order.findAll({
        attributes: ["id", "invoiceCode", "status", "paymentStatus", "totalPrice", "createdAt"],
        include: [
          {
            model: User,
            as: "user",
            attributes: ["name"],
          },
        ],
        order: [["createdAt", "DESC"]],
        limit: 5,
      }),
      Order.findAll({
        attributes: [
          "status",
          [sequelize.fn("COUNT", sequelize.col("Order.id")), "totalCount"],
        ],
        where: {
          status: {
            [Op.in]: DASHBOARD_PENDING_SUMMARY_STATUSES,
          },
        },
        group: ["status"],
      }),
      Order.findAll({
        where: {
          ...sevenDaysWhere,
          paymentStatus: "paid",
        },
        attributes: ["totalPrice", "createdAt"],
      }),
      Order.count({
        where: sevenDaysWhere,
      }),
      Order.count({
        where: {
          ...sevenDaysWhere,
          paymentStatus: "paid",
        },
      }),
      Order.count({
        where: {
          ...sevenDaysWhere,
          status: "completed",
        },
      }),
      Order.sum("totalPrice", {
        where: {
          ...sevenDaysWhere,
          paymentStatus: "paid",
        },
      }),
    ]);

    const pendingSummaryBase = DASHBOARD_PENDING_SUMMARY_STATUSES.reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {});

    pendingSummaryRows.forEach((row) => {
      const status = String(row.status || "").toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(pendingSummaryBase, status)) {
        return;
      }

      pendingSummaryBase[status] = Number(row.get("totalCount") || 0);
    });

    const chartKeys = [];
    const chartLabels = [];
    const dailyRevenueByKey = {};

    for (let offset = 0; offset < 7; offset += 1) {
      const targetDate = new Date(sevenDaysStart);
      targetDate.setDate(sevenDaysStart.getDate() + offset);
      const key = toDateKey(targetDate);

      chartKeys.push(key);
      chartLabels.push(DASHBOARD_DAY_LABEL_FORMATTER.format(targetDate));
      dailyRevenueByKey[key] = 0;
    }

    paidOrders7d.forEach((order) => {
      const key = toDateKey(new Date(order.createdAt));
      if (!Object.prototype.hasOwnProperty.call(dailyRevenueByKey, key)) {
        return;
      }

      dailyRevenueByKey[key] += Number(order.totalPrice || 0);
    });

    const totalRevenue = Number(totalRevenueRaw || 0);
    const revenue7dPaid = Number(revenue7dPaidRaw || 0);

    const paidRate7d = orders7dTotal > 0 ? (orders7dPaidCount / orders7dTotal) * 100 : 0;
    const completionRate7d = orders7dTotal > 0 ? (orders7dCompletedCount / orders7dTotal) * 100 : 0;
    const avgTicket7d = orders7dPaidCount > 0 ? revenue7dPaid / orders7dPaidCount : 0;

    return renderAdmin(res, "pages/admin/dashboard", {
      title: "Dashboard",
      activePage: "dashboard",
      head: adminPageAssets.dashboardHead,
      scripts: adminPageAssets.dashboardScripts,
      adminName: res.locals.currentUser?.name || "Admin",
      stats: {
        totalOrders,
        totalRevenue,
        ordersToday,
        pendingOrders,
      },
      pendingSummary: pendingSummaryBase,
      recentOrders,
      dashboardChart: {
        labels: chartLabels,
        data: chartKeys.map((key) => Number(dailyRevenueByKey[key] || 0)),
      },
      quickStats: {
        paidRate7d,
        completionRate7d,
        avgTicket7d,
      },
    });
  }),
);

router.get(
  "/products",
  asyncHandler(async (_req, res) => {
    const products = await Product.scope("admin").findAll({
      include: [{ model: Category, as: "category" }],
      order: [["createdAt", "DESC"]],
    });

    return renderAdmin(res, "pages/admin/products/products", {
      title: "Products",
      activePage: "products",
      products,
    });
  }),
);

router.get(
  "/products/create",
  asyncHandler(async (_req, res) => {
    const categories = await categoryService.listCategories();

    return renderAdmin(res, "pages/admin/products/product-form", {
      title: "Create Product",
      activePage: "products",
      product: null,
      categories,
    });
  }),
);

router.get(
  "/products/edit/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/products",
  }),
  asyncHandler(async (req, res) => {
    const product = await productService.getById(req.params.id, { includeInactive: true });
    const categories = await categoryService.listCategories();

    return renderAdmin(res, "pages/admin/products/product-form", {
      title: "Edit Product",
      activePage: "products",
      product,
      categories,
    });
  }),
);

router.post(
  "/products/create",
  uploadProductImage,
  validateRequest({
    source: "body",
    fields: productCreateSchema,
    mode: "web",
    redirectTo: "/admin/products/create",
  }),

  asyncHandler(async (req, res) => {
    try {
      await productService.create(req.body);
      return redirectWithMessage(res, "/admin/products", {
        success: "Product created",
      });
    } catch (error) {
      if (req.body.imageUrl) {
        await deleteUploadedFile(req.body.imageUrl);
      }

      return redirectWithMessage(res, "/admin/products/create", {
        error: error?.message || "Failed to create product",
      });
    }
  }),
);

router.post(
  "/products/edit/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/products",
  }),
  uploadProductImage,
  asyncHandler(async (req, res) => {
    const product = await productService.getById(req.params.id, { includeInactive: true });
    const oldImageUrl = product.imageUrl;
    const hasNewImage = Boolean(req.file?.filename && req.body.imageUrl);

    try {
      await productService.update(req.params.id, req.body);
    } catch (error) {
      if (hasNewImage) {
        await deleteUploadedFile(req.body.imageUrl);
      }

      return redirectWithMessage(res, `/admin/products/edit/${req.params.id}`, {
        error: error?.message || "Failed to update product",
      });
    }

    if (hasNewImage && isSafeProductImagePath(oldImageUrl) && oldImageUrl !== req.body.imageUrl) {
      await deleteUploadedFile(oldImageUrl);
    }

    return redirectWithMessage(res, "/admin/products", { success: "Product updated" });
  }),
);

router.post(
  "/products/delete/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/products",
  }),
  asyncHandler(async (req, res) => {
    await productService.remove(req.params.id);

    return redirectWithMessage(res, "/admin/products", { 
      success: "Product deactivated" });
  }),
);

router.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const categories = await categoryService.listCategories();

    return renderAdmin(res, "pages/admin/categories/categories", {
      title: "Categories",
      activePage: "categories",
      categories,
    });
  }),
);

router.post(
  "/categories/create",
  validateRequest({
    source: "body",
    fields: categorySchema,
    mode: "web",
    redirectTo: "/admin/categories",
  }),
  asyncHandler(async (req, res) => {
    await categoryService.createCategory(req.body);
    return redirectWithMessage(res, "/admin/categories", { success: "Category created" });
  }),
);

router.post(
  "/categories/edit/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/categories",
  }),
  validateRequest({
    source: "body",
    fields: categorySchema,
    mode: "web",
    redirectTo: "/admin/categories",
  }),
  asyncHandler(async (req, res) => {
    await categoryService.updateCategory(req.params.id, req.body);
    return redirectWithMessage(res, "/admin/categories", { success: "Category updated" });
  }),
);

router.post(
  "/categories/delete/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/categories",
  }),
  asyncHandler(async (req, res) => {
    await categoryService.deleteCategory(req.params.id);
    return redirectWithMessage(res, "/admin/categories", { success: "Category deleted" });
  }),
);

router.get(
  "/orders",
  validateRequest({
    source: "query",
    fields: statusQuerySchema,
    allowUnknown: true,
    mode: "web",
    redirectTo: "/admin/orders",
  }),
  asyncHandler(async (req, res) => {
    const currentStatus = req.query.status ? String(req.query.status) : "all";
    const orders = await listOrders(req.user, { status: currentStatus });

    return renderAdmin(res, "pages/admin/orders/order", {
      title: "Orders",
      activePage: "orders",
      currentStatus,
      orders,
    });
  }),
);

router.get(
  "/orders/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/orders",
  }),
  asyncHandler(async (req, res) => {
    const order = await getOrderById(req.params.id, req.user);

    return renderAdmin(res, "pages/admin/orders/order-details", {
      title: "Order Detail",
      activePage: "orders",
      order,
    });
  }),
);

router.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const { month: selectedMonth, year: selectedYear } = parseReportMonthYear(req.query);

    const startDate = new Date(selectedYear, selectedMonth - 1, 1);
    const endDate = new Date(selectedYear, selectedMonth, 1);
    const baseDateWhere = {
      [Op.gte]: startDate,
      [Op.lt]: endDate,
    };

    const paidPipelineOrderWhere = {
      createdAt: baseDateWhere,
      paymentStatus: "paid",
      status: {
        [Op.in]: REPORT_PAID_ORDER_STATUSES,
      },
    };

    const [ordersInPeriod, topProductRows, paymentMethodRows, orderStatusRows] =
      await Promise.all([
        Order.findAll({
          where: paidPipelineOrderWhere,
          attributes: ["id", "totalPrice", "createdAt"],
          order: [["createdAt", "ASC"]],
        }),
        OrderItem.findAll({
          attributes: [
            "productId",
            "productName",
            [
              sequelize.fn("SUM", sequelize.col("OrderItem.quantity")),
              "totalQuantity",
            ],
            [
              sequelize.literal("SUM(OrderItem.price * OrderItem.quantity)"),
              "totalRevenue",
            ],
          ],
          include: [
            {
              model: Order,
              as: "order",
              attributes: [],
              required: true,
              where: paidPipelineOrderWhere,
            },
          ],
          group: ["productId", "productName"],
          order: [[sequelize.literal("totalQuantity"), "DESC"]],
          limit: 5,
          subQuery: false,
        }),
        Payment.findAll({
          attributes: [
            "method",
            [
              sequelize.fn("SUM", sequelize.col("Payment.amount")),
              "totalAmount",
            ],
          ],
          where: {
            status: "success",
            method: {
              [Op.in]: REPORT_PAYMENT_METHODS,
            },
          },
          include: [
            {
              model: Order,
              as: "order",
              attributes: [],
              required: true,
              where: paidPipelineOrderWhere,
            },
          ],
          group: ["Payment.method"],
          subQuery: false,
        }),
        Order.findAll({
          attributes: [
            "status",
            [sequelize.fn("COUNT", sequelize.col("Order.id")), "totalCount"],
          ],
          where: {
            createdAt: baseDateWhere,
          },
          group: ["status"],
        }),
      ]);

    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const dailyRevenue = Array.from({ length: daysInMonth }, () => 0);

    ordersInPeriod.forEach((order) => {
      const day = new Date(order.createdAt).getDate();
      dailyRevenue[day - 1] += Number(order.totalPrice || 0);
    });

    const totalRevenue = ordersInPeriod.reduce((sum, order) => {
      return sum + Number(order.totalPrice || 0);
    }, 0);

    const paymentMethodTotals = REPORT_PAYMENT_METHODS.reduce((acc, method) => {
      acc[method] = 0;
      return acc;
    }, {});

    paymentMethodRows.forEach((row) => {
      const method = String(row.method || "").toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(paymentMethodTotals, method)) {
        return;
      }

      paymentMethodTotals[method] = Number(row.get("totalAmount") || 0);
    });

    const orderStatusTotals = REPORT_ORDER_STATUSES.reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {});

    orderStatusRows.forEach((row) => {
      const status = String(row.status || "").toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(orderStatusTotals, status)) {
        return;
      }

      orderStatusTotals[status] = Number(row.get("totalCount") || 0);
    });

    const topProducts = topProductRows.map((row) => ({
      name: row.productName || `Product #${row.productId}`,
      quantity: Number(row.get("totalQuantity") || 0),
      revenue: Number(row.get("totalRevenue") || 0),
    }));

    const reportData = {
      dailyRevenue: {
        labels: dailyRevenue.map((_value, index) => String(index + 1)),
        data: dailyRevenue,
      },
      paymentMethods: {
        labels: REPORT_PAYMENT_METHODS,
        data: REPORT_PAYMENT_METHODS.map((method) => Number(paymentMethodTotals[method] || 0)),
      },
      orderStatuses: {
        labels: REPORT_ORDER_STATUSES,
        data: REPORT_ORDER_STATUSES.map((status) => Number(orderStatusTotals[status] || 0)),
      },
      topProducts,
    };

 return renderAdmin(res, "pages/admin/reports", {
   title: "Reports",
   activePage: "reports",
   selectedMonth,
   selectedYear,
   totalRevenue,
   totalOrders: ordersInPeriod.length,
   avgOrderValue: ordersInPeriod.length > 0 ? totalRevenue / ordersInPeriod.length : 0,
   completedOrders: orderStatusTotals["completed"] || 0,
   chart: reportData.dailyRevenue,
   reportData,
 });
  }),
);

router.get("/settings", (_req, res) => {
  return renderAdmin(res, "pages/admin/settings", {
    title: "Settings",
    activePage: "settings",
  });
});

router.get(
  "/users",
  asyncHandler(async (_req, res) => {
    const users = await User.findAll({
      attributes: ["id", "name", "email", "role", "createdAt"],
      order: [["createdAt", "DESC"]],
    });

    return renderAdmin(res, "pages/admin/users/users", {
      title: "Users",
      activePage: "users",
      users,
    });
  }),
);

router.post(
  "/users/role/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/admin/users",
  }),
  validateRequest({
    source: "body",
    fields: userRoleSchema,
    mode: "web",
    redirectTo: "/admin/users",
  }),
  asyncHandler(async (req, res) => {
    const role = req.body.role;

    const user = await User.findByPk(Number(req.params.id));
    if (!user) {
      throw new Error("user not found");
    }

    user.role = role;
    await user.save();

    return redirectWithMessage(res, "/admin/users", { success: "User role updated" });
  }),
);

export default router;
