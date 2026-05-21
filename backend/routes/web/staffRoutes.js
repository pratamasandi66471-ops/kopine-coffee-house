import express from "express";
import { Op } from "sequelize";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { allowRoles } from "../../middleware/roleMiddleware.js";
import { validateRequest } from "../../middleware/requestValidator.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { renderStaff } from "../../utils/renderStaff.js";
import { Order, Payment, Product, User } from "../../models/index.js";
import * as productService from "../../services/productService.js";
import { getOrderById, listOrders, updateOrderStatus } from "../../services/orderService.js";
import { confirmManualPayment } from "../../services/paymentService.js";
import { idParamSchema, orderStatusSchema, statusQuerySchema } from "../../validators/requestSchemas.js";

const router = express.Router();

const STAFF_QUEUE_STATUSES = ["paid", "processing", "ready"];
const STAFF_LOW_STOCK_THRESHOLD = 5;

const staffPageAssets = {
  dashboardHead: '<link rel="stylesheet" href="/css/pages/staff/dashboard.css">',
  dashboardScripts: '<script src="/js/staff/dashboard.js" defer></script>',
  ordersHead: '<link rel="stylesheet" href="/css/pages/staff/orders.css">',
  ordersScripts: '<script src="/js/staff/order.js" defer></script>',
  receiptHead: '<link rel="stylesheet" href="/css/pages/staff/order-receipt.css">',
  receiptScripts: '<script src="/js/staff/order-receipt.js" defer></script>',
};

const mapLatestPaymentByOrderId = (rows) => {
  const methodByOrderId = new Map();

  rows.forEach((payment) => {
    if (!methodByOrderId.has(payment.orderId)) {
      methodByOrderId.set(payment.orderId, {
        method: payment.method || "-",
        status: payment.status || "pending",
      });
    }
  });

  return methodByOrderId;
};

const serializeOrderCard = (order, paymentMap) => {
  const payment = paymentMap.get(order.id) || { method: "-", status: "pending" };

  return {
    id: order.id,
    invoiceCode: order.invoiceCode,
    customerName: order.user?.name || "Guest",
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: payment.method,
    paymentRecordStatus: payment.status,
    totalPrice: Number(order.totalPrice || 0),
    createdAt: order.createdAt,
  };
};

const getLatestPaymentFromOrder = (order) => {
  const payments = Array.isArray(order?.payments) ? order.payments : [];

  if (payments.length === 0) {
    return { method: "-", status: "pending" };
  }

  const latest = payments.reduce((currentLatest, payment) => {
    if (!currentLatest) {
      return payment;
    }

    const currentDate = new Date(currentLatest.createdAt || 0).getTime();
    const nextDate = new Date(payment.createdAt || 0).getTime();
    return nextDate > currentDate ? payment : currentLatest;
  }, null);

  return {
    method: latest?.method || "-",
    status: latest?.status || "pending",
  };
};

const serializeIncomingOrder = (order) => {
  const latestPayment = getLatestPaymentFromOrder(order);

  return {
    id: order.id,
    invoiceCode: order.invoiceCode,
    customerName: order.user?.name || "Guest",
    orderType: order.orderType,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: latestPayment.method,
    totalPrice: Number(order.totalPrice || 0),
    createdAt: order.createdAt,
  };
};

const buildStaffOrdersWidgets = async () => {
  const dashboardPayload = await buildStaffDashboardPayload();
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);

  const [todayOrders, todayRevenueRaw] = await Promise.all([
    Order.count({
      where: {
        createdAt: {
          [Op.gte]: todayStart,
          [Op.lt]: tomorrowStart,
        },
      },
    }),
    Order.sum("totalPrice", {
      where: {
        paymentStatus: "paid",
        createdAt: {
          [Op.gte]: todayStart,
          [Op.lt]: tomorrowStart,
        },
      },
    }),
  ]);

  return {
    metrics: dashboardPayload.metrics,
    paymentStats: {
      pendingCashPayment: dashboardPayload.quickStats.pendingCashPayment,
      qrisManualWaiting: dashboardPayload.quickStats.qrisManualWaiting,
    },
    lowStockItems: (dashboardPayload.lowStockItems || []).slice(0, 5),
    todaySummary: {
      totalOrders: todayOrders,
      totalRevenue: Number(todayRevenueRaw || 0),
      avgPrepTimeMinutes: dashboardPayload.quickStats.avgPrepTimeMinutes,
    },
  };
};

const buildStaffDashboardPayload = async () => {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);

  const sevenDaysStart = new Date(todayStart);
  sevenDaysStart.setDate(sevenDaysStart.getDate() - 6);

  const [
    paidOrders,
    processingOrders,
    readyOrders,
    completedToday,
    recentOrdersRows,
    queueOrdersRows,
    pendingCashPayment,
    qrisManualWaiting,
    prepOrdersRows,
    lowStockItemsRows,
  ] = await Promise.all([
    Order.count({ where: { status: "paid" } }),
    Order.count({ where: { status: "processing" } }),
    Order.count({ where: { status: "ready" } }),
    Order.count({
      where: {
        status: "completed",
        updatedAt: {
          [Op.gte]: todayStart,
          [Op.lt]: tomorrowStart,
        },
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
      limit: 8,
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
      where: {
        status: {
          [Op.in]: STAFF_QUEUE_STATUSES,
        },
      },
      order: [["createdAt", "ASC"]],
      limit: 12,
    }),
    Payment.count({
      where: {
        method: "cash",
        status: "pending",
      },
      include: [
        {
          model: Order,
          as: "order",
          required: true,
          attributes: [],
          where: {
            paymentStatus: {
              [Op.ne]: "paid",
            },
          },
        },
      ],
    }),
    Payment.count({
      where: {
        method: "qris_manual",
        status: "pending",
      },
      include: [
        {
          model: Order,
          as: "order",
          required: true,
          attributes: [],
          where: {
            paymentStatus: {
              [Op.ne]: "paid",
            },
          },
        },
      ],
    }),
    Order.findAll({
      attributes: ["createdAt", "updatedAt"],
      where: {
        status: "completed",
        updatedAt: {
          [Op.gte]: sevenDaysStart,
          [Op.lt]: tomorrowStart,
        },
      },
      order: [["updatedAt", "DESC"]],
      limit: 120,
    }),
    Product.scope("admin").findAll({
      attributes: ["id", "name", "stock"],
      where: {
        isActive: true,
        stock: {
          [Op.lte]: STAFF_LOW_STOCK_THRESHOLD,
        },
      },
      order: [["stock", "ASC"], ["name", "ASC"]],
      limit: 5,
    }),
  ]);

  const allOrderIds = Array.from(new Set([
    ...recentOrdersRows.map((order) => order.id),
    ...queueOrdersRows.map((order) => order.id),
  ]));

  let latestPaymentMap = new Map();

  if (allOrderIds.length > 0) {
    const paymentRows = await Payment.findAll({
      attributes: ["orderId", "method", "status", "createdAt"],
      where: {
        orderId: {
          [Op.in]: allOrderIds,
        },
      },
      order: [["orderId", "ASC"], ["createdAt", "DESC"]],
    });

    latestPaymentMap = mapLatestPaymentByOrderId(paymentRows);
  }

  const prepDurations = prepOrdersRows
    .map((order) => {
      const start = new Date(order.createdAt).getTime();
      const end = new Date(order.updatedAt).getTime();
      return Math.max(0, (end - start) / 60000);
    })
    .filter((duration) => Number.isFinite(duration));

  const avgPrepTimeMinutes = prepDurations.length > 0
    ? Math.round(prepDurations.reduce((sum, current) => sum + current, 0) / prepDurations.length)
    : 18;

  const activeOrders = paidOrders + processingOrders + readyOrders;

  return {
    metrics: {
      activeOrders,
      paidOrders,
      processingOrders,
      readyOrders,
      completedToday,
    },
    recentOrders: recentOrdersRows.map((order) => serializeOrderCard(order, latestPaymentMap)),
    activeQueue: queueOrdersRows.map((order) => serializeOrderCard(order, latestPaymentMap)),
    quickStats: {
      pendingCashPayment,
      qrisManualWaiting,
      ordersReady: readyOrders,
      avgPrepTimeMinutes,
    },
    lowStockItems: lowStockItemsRows.map((product) => ({
      id: product.id,
      name: product.name,
      stock: Number(product.stock || 0),
    })),
    generatedAt: now.toISOString(),
  };
};

router.use(authMiddleware, allowRoles("staff", "admin"));

router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const dashboardPayload = await buildStaffDashboardPayload();

    return renderStaff(res, "pages/staff/dashboard", {
      title: "Staff Dashboard",
      activePage: "dashboard",
      head: staffPageAssets.dashboardHead,
      scripts: staffPageAssets.dashboardScripts,
      staffName: res.locals.currentUser?.name || "Staff",
      ...dashboardPayload,
    });
  }),
);

router.get(
  "/dashboard/data",
  asyncHandler(async (_req, res) => {
    const dashboardPayload = await buildStaffDashboardPayload();
    return res.json(dashboardPayload);
  }),
);

router.get(
  "/orders",
  validateRequest({
    source: "query",
    fields: statusQuerySchema,
    allowUnknown: true,
    mode: "web",
    redirectTo: "/staff/orders",
  }),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : "all";
    const [orders, widgets] = await Promise.all([
      listOrders(req.user, { status }),
      buildStaffOrdersWidgets(),
    ]);

    const serializedOrders = orders.map((order) => serializeIncomingOrder(order));

    return renderStaff(res, "pages/staff/orders", {
      title: "Orders",
      activePage: "orders",
      head: staffPageAssets.ordersHead,
      scripts: staffPageAssets.ordersScripts,
      staffName: res.locals.currentUser?.name || "Staff",
      orders: serializedOrders,
      currentStatus: status || "all",
      widgets,
      generatedAt: new Date().toISOString(),
    });
  }),
);

router.get(
  "/orders/data",
  asyncHandler(async (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : "all";
      const [orders, widgets] = await Promise.all([
        listOrders(req.user, { status }),
        buildStaffOrdersWidgets(),
      ]);

      const serializedOrders = orders.map((order) => serializeIncomingOrder(order));

      return res.json({
        data: serializedOrders,
        widgets,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      return res.status(500).json({
        message: error?.message || "Gagal mengambil data orders.",
        data: [],
      });
    }
  }),
);

router.get(
  "/orders/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/staff/orders",
  }),
  asyncHandler(async (req, res) => {
    const order = await getOrderById(req.params.id, req.user);

    return renderStaff(res, "pages/staff/order-detail", {
      title: "Order Detail",
      activePage: "orders",
      order,
    });
  }),
);

router.get(
  "/orders/:id/receipt",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/staff/orders",
  }),
  asyncHandler(async (req, res) => {
    const order = await getOrderById(req.params.id, req.user);

    return renderStaff(res, "pages/staff/order-receipt", {
      title: "Order Receipt",
      activePage: "orders",
      head: staffPageAssets.receiptHead,
      scripts: staffPageAssets.receiptScripts,
      order,
    });
  }),
);

router.post(
  "/orders/:id/status",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/staff/orders",
  }),
  validateRequest({
    source: "body",
    fields: orderStatusSchema,
    mode: "web",
    redirectTo: (req) => `/staff/orders/${req.params.id}`,
  }),
  asyncHandler(async (req, res) => {
    const nextStatus = req.body.status;
    await updateOrderStatus(req.params.id, nextStatus, req.user.role);
    return res.redirect(`/staff/orders/${req.params.id}?success=Status+updated`);
  }),
);

router.post(
  "/orders/:id/confirm-payment",
  validateRequest({
    source: "params",
    fields: idParamSchema,
    mode: "web",
    redirectTo: "/staff/orders",
  }),
  asyncHandler(async (req, res) => {
    await confirmManualPayment(req.params.id);

    return res.redirect(
      `/staff/orders/${req.params.id}?success=Payment+confirmed`,
    );
  }),
);

router.get(
  "/stock",
  asyncHandler(async (_req, res) => {
    const products = await productService.getAll({ includeInactive: true });

    return renderStaff(res, "pages/staff/stock", {
      title: "Stock",
      activePage: "stock",
      products,
    });
  }),
);

export default router;
