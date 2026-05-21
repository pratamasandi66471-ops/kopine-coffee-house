import { toHttpError } from "../utils/httpError.js";
import { isApiRequest } from "../utils/isApiRequest.js";

export const notFoundApiHandler = (req, res, next) => {
  if (req.originalUrl.startsWith("/api")) {
    return res.status(404).json({
      success: false,
      message: "API route not found",
    });
  }

  return next();
};

export const notFoundPageHandler = (req, res) => {
  return res.status(404).render("pages/customer/404", {
    title: "Page Not Found",
    layoutType: "main",
  });
};

export const globalErrorHandler = (error, req, res, _next) => {
  const normalized = toHttpError(error);

  if (process.env.NODE_ENV !== "production") {
    console.error("[error]", {
      status: normalized.status,
      message: normalized.message,
      stack: error?.stack,
    });
  }

  if (isApiRequest(req)) {
    return res.status(normalized.status).json({
      success: false,
      message: normalized.message,
      ...(process.env.NODE_ENV !== "production" && { stack: error?.stack }),
    });
  }

  return res.status(normalized.status).render("pages/customer/error", {
    title: normalized.status === 403 ? "Forbidden" : "Error",
    message: normalized.message,
    status: normalized.status,
    layoutType: "main",
  });
};
