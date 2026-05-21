import csrf from "csurf";
import { isApiRequest } from "../utils/isApiRequest.js";

const csrfProtection = csrf({ cookie: false });

const CSRF_IGNORED_PATHS = new Set([
  "/api/payments/webhook",
]);

export const conditionalCsrfProtection = (req, res, next) => {
  if (CSRF_IGNORED_PATHS.has(req.path)) {
    return next();
  }

  return csrfProtection(req, res, next);
};

export const injectCsrfToken = (req, res, next) => {
  if (typeof req.csrfToken !== "function") {
    return next();
  }

  try {
    res.locals.csrfToken = req.csrfToken();
    return next();
  } catch (error) {
    return next(error);
  }
};

export const csrfErrorHandler = (error, req, res, next) => {
  if (error.code !== "EBADCSRFTOKEN") {
    return next(error);
  }

  if (isApiRequest(req)) {
    return res.status(403).json({
      success: false,
      message: "Invalid CSRF token",
    });
  }

  return res.status(403).render("pages/customer/error", {
    title: "Forbidden",
    message: "Invalid CSRF token",
    status: 403,
    layoutType: "main",
  });
};
