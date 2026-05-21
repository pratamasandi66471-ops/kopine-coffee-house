import express from "express";
import { Op } from "sequelize";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { allowRoles } from "../../middleware/roleMiddleware.js";
import { validateRequest } from "../../middleware/requestValidator.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { renderCustomer } from "../../utils/renderCustomer.js";
import { getCartByUser } from "../../services/cartService.js";
import { listOrders, getOrderById } from "../../services/orderService.js";
import * as categoryService from "../../services/categoryService.js";
import * as productService from "../../services/productService.js";
import { OrderItem, Product, sequelize } from "../../models/index.js";
import { idParamSchema, orderLookupQuerySchema } from "../../validators/requestSchemas.js";

const router = express.Router();

const customerPageHeads = {
  home: [
    '<link rel="stylesheet" href="/css/components/card.css">',
    '<link rel="stylesheet" href="/css/pages/home.css">',
  ].join("\n"),
  menu: [
    '<link rel="stylesheet" href="/css/components/card.css">',
    '<link rel="stylesheet" href="/css/pages/menu.css">',
  ].join("\n"),
  productDetail: '<link rel="stylesheet" href="/css/components/card.css">',
  cartCheckout: '<link rel="stylesheet" href="/css/pages/cart-checkout.css">',
  orderHistory: '<link rel="stylesheet" href="/css/pages/customer/order-history.css">',
  auth: '<link rel="stylesheet" href="/css/pages/auth.css">',
};

const mapCartForView = (cartData) => {
  const cart = (cartData.items || []).map((item) => ({
    id: item.id,
    name: item.product?.name || "Unknown Product",
    type: "Coffee Menu",
    image: item.product?.imageUrl || "/images/placeholder.jpg",
    qty: item.quantity,
    price: Number(item.product?.price || 0),
  }));

  const subtotal = Number(cartData.subtotal || 0);
  const tax = Math.round(subtotal * 0.11);
  const adminFee = cart.length > 0 ? 5000 : 0;
  const total = subtotal + tax + adminFee;

  return {
    cart,
    subtotal,
    tax,
    adminFee,
    total,
  };
};

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const bestSellerRows = await OrderItem.findAll({
      attributes: [
        "productId",
        [sequelize.fn("SUM", sequelize.col("quantity")), "soldQty"],
      ],
      group: ["productId"],
      order: [[sequelize.literal("soldQty"), "DESC"]],
      limit: 3,
      raw: true,
    });

    const bestSellerIds = bestSellerRows.map((row) => Number(row.productId)).filter((id) => id > 0);
    const soldQtyMap = bestSellerRows.reduce((acc, row) => {
      const productId = Number(row.productId);
      if (!productId) {
        return acc;
      }

      acc[productId] = Number(row.soldQty || 0);
      return acc;
    }, {});

    let bestSellerProducts = [];

    if (bestSellerIds.length > 0) {
      const products = await Product.findAll({
        where: {
          id: { [Op.in]: bestSellerIds },
          isActive: true,
        },
      });

      const productMap = new Map(products.map((product) => [product.id, product]));

      bestSellerProducts = bestSellerIds
        .map((id) => {
          const product = productMap.get(id);
          if (!product) {
            return null;
          }

          return {
            id: product.id,
            name: product.name,
            description: product.description,
            price: Number(product.price || 0),
            imageUrl: product.imageUrl,
            soldQty: soldQtyMap[id] || 0,
          };
        })
        .filter(Boolean);
    }

    if (bestSellerProducts.length === 0) {
      const fallbackProducts = await productService.getAll({ includeInactive: false });
      bestSellerProducts = fallbackProducts.slice(0, 3).map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        price: Number(product.price || 0),
        imageUrl: product.imageUrl,
        soldQty: 0,
      }));
    }

    const locationUrl = "https://www.google.com/maps/search/?api=1&query=Web%20Coffee";

    return renderCustomer(res, "pages/customer/home", {
      title: "Coffee Shop Home",
      bodyClass: "home-page-body",
      bestSellerProducts,
      locationUrl,
      head: customerPageHeads.home,
      scripts: '<script src="/js/customer/home.js" defer></script>',
    });
  }),
);

router.get("/login", (_req, res) => {
  return renderCustomer(res, "pages/customer/login", {
    title: "Login",
    head: customerPageHeads.auth,
    successMessage: _req.query.registered ? "Registrasi berhasil. Silakan login." : undefined,
  });
});

router.get("/register", (_req, res) => {
  return renderCustomer(res, "pages/customer/register", {
    title: "Register",
    head: customerPageHeads.auth,
    successMessage: _req.query.registered ? "Registrasi berhasil. Silakan login." : undefined,
  });
});

router.get(
  "/menu",
  asyncHandler(async (req, res) => {
    const searchQuery = String(req.query.q || "").trim();
    const selectedSort = ["newest", "price_asc", "price_desc"].includes(String(req.query.sort || ""))
      ? String(req.query.sort)
      : "newest";
    const requestedCategory = Number.parseInt(req.query.category, 10);
    const selectedCategory = Number.isInteger(requestedCategory) && requestedCategory > 0 ? requestedCategory : null;

    const [products, allActiveProducts, categories] = await Promise.all([
      productService.getAll({
        includeInactive: false,
        categoryId: selectedCategory || undefined,
        search: searchQuery,
        sort: selectedSort,
      }),
      productService.getAll({ includeInactive: false }),
      categoryService.listCategories(),
    ]);

    const categoryCounts = allActiveProducts.reduce((acc, product) => {
      if (!product.categoryId) {
        return acc;
      }

      const key = String(product.categoryId);
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return renderCustomer(res, "pages/customer/menu", {
      title: "Menu",
      bodyClass: "menu-page-body",
      head: customerPageHeads.menu,
      products: products.map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        price: product.price,
        imageUrl: product.imageUrl,
      })),
      categories: categories.map((category) => ({
        id: category.id,
        name: category.name,
      })),
      selectedCategory,
      selectedSort,
      searchQuery,
      filteredCount: products.length,
      totalCount: allActiveProducts.length,
      categoryCounts,
    });
  }),
);

router.get(
  "/product/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  asyncHandler(async (req, res) => {
    const product = await productService.getById(req.params.id, { includeInactive: false });

    return renderCustomer(res, "pages/customer/product-detail", {
      title: product.name,
      layoutType: "main",
      bodyClass: "product-detail-page-body",
      head: customerPageHeads.productDetail,
      scripts: '<script src="/js/customer/product-detail.js" defer></script>',
      product,
    });
  }),
);

router.get(
  "/cart",
  authMiddleware,
  allowRoles("customer"),
  asyncHandler(async (req, res) => {
    const cartData = await getCartByUser(req.user.id);
    const summary = mapCartForView(cartData);

    return renderCustomer(res, "pages/customer/cart", {
      title: "Your Cart",
      head: customerPageHeads.cartCheckout,
      ...summary,
    });
  }),
);

router.get(
  "/checkout",
  authMiddleware,
  allowRoles("customer"),
  asyncHandler(async (req, res) => {
    const cartData = await getCartByUser(req.user.id);
    const summary = mapCartForView(cartData);

    return renderCustomer(res, "pages/customer/checkout", {
      title: "Checkout",
      head: customerPageHeads.cartCheckout,
      ...summary,
    });
  }),
);

router.get(
  "/order-history",
  authMiddleware,
  allowRoles("customer"),
  asyncHandler(async (req, res) => {
    const orders = await listOrders(req.user, {});

    return renderCustomer(res, "pages/customer/order-history", {
      title: "Order History",
      head: customerPageHeads.orderHistory,
      orders,
    });
  }),
);

router.get(
  "/order-success",
  validateRequest({
    source: "query",
    fields: orderLookupQuerySchema,
    allowUnknown: true,
    mode: "web",
    redirectTo: "/order-success",
  }),
  asyncHandler(async (req, res) => {
    if (!req.session?.user || req.session.user.role !== "customer") {
      return renderCustomer(res, "pages/customer/order-success", {
        title: "Order Success",
        order: null,
      });
    }

    const requestedOrderId = req.query.orderId || null;
    const orders = await listOrders(req.session.user, {});
    const order = requestedOrderId
      ? await getOrderById(requestedOrderId, req.session.user)
      : orders[0] || null;

    return renderCustomer(res, "pages/customer/order-success", {
      title: "Order Success",
      order,
    });
  }),
);

router.get(
  "/order-tracking",
  validateRequest({
    source: "query",
    fields: orderLookupQuerySchema,
    allowUnknown: true,
    mode: "web",
    redirectTo: "/order-tracking",
  }),
  asyncHandler(async (req, res) => {
    if (!req.session?.user || req.session.user.role !== "customer") {
      return renderCustomer(res, "pages/customer/order-tracking", {
        title: "Order Tracking",
        order: null,
      });
    }

    const requestedOrderId = req.query.orderId || null;
    const orders = await listOrders(req.session.user, {});
    const order = requestedOrderId
      ? await getOrderById(requestedOrderId, req.session.user)
      : orders[0] || null;

    return renderCustomer(res, "pages/customer/order-tracking", {
      title: "Order Tracking",
      order,
    });
  }),
);

export default router;
