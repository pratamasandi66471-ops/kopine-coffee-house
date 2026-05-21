import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import session from "express-session";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";
import expressLayouts from "express-ejs-layouts";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";

import adminRoutes from "./routes/web/adminRoutes.js";
import staffRoutes from "./routes/web/staffRoutes.js";
import customerRoutes from "./routes/web/customerRoutes.js";

import {
  conditionalCsrfProtection,
  injectCsrfToken,
  csrfErrorHandler,
} from "./middleware/csrfMiddleware.js";
import {
  globalErrorHandler,
  notFoundApiHandler,
  notFoundPageHandler,
} from "./middleware/errorHandler.js";
import { isSafeProductImagePath } from "./utils/productImageUpload.js";

dotenv.config();

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const viewsDir = path.resolve(__dirname, "../views");
const publicDir = path.resolve(__dirname, "../public");

app.set("view engine", "ejs");
app.set("views", viewsDir);
app.set("layout", "layouts/base");
app.use(expressLayouts);

app.use(cors({ origin: true, credentials: true }));
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));
app.use("/css", express.static(path.join(publicDir, "css")));

app.use(
  session({
    name: "coffee.sid",
    secret: process.env.SESSION_SECRET || "coffee-shop-secret",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.use(conditionalCsrfProtection);
app.use(injectCsrfToken);

app.use((req, res, next) => {
  res.locals.currentUser = req.session?.user || null;
  res.locals.layoutType = res.locals.layoutType || "main";
  res.locals.currentPath = req.path || "/";
  res.locals.cartCount = req.session.cartCount || 0;

  res.locals.successMessage = req.query.success || null;
  res.locals.errorMessage = req.query.error || null;

  res.locals.isValidImageUrl = (url) => {
    if (!url || typeof url !== "string") return false;

    if (isSafeProductImagePath(url)) {
      return true;
    }

    try {
      const urlObj = new URL(url);
      return ["http:", "https:"].includes(urlObj.protocol);
    } catch {
      return false;
    }
  };

  res.locals.getSafeImageUrl = (url, fallback = "/images/placeholder.jpg") => {
    return res.locals.isValidImageUrl(url) ? url : fallback;
  };

  return next();
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);

app.use("/auth", authRoutes);
app.use("/", customerRoutes);
app.use("/admin", adminRoutes);
app.use("/staff", staffRoutes);

app.get("/health", (_req, res) => {
  return res.json({ status: "ok" });
});

app.use(notFoundApiHandler);
app.use(notFoundPageHandler);
app.use(csrfErrorHandler);
app.use(globalErrorHandler);

export default app;
