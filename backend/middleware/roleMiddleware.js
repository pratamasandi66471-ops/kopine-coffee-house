import { isApiRequest } from "../utils/isApiRequest.js";

export const allowRoles = (...allowedRoles) => {
  return (req, res, next) => {

    if (!req.user || !allowedRoles.includes(req.user.role)) {

      if (isApiRequest(req)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden",
        });
      }

      return res.status(403).render("pages/customer/error", {
        title: "Forbidden",
        message: "You do not have access to this page",
        status: 403,
        layoutType: "main",
      });
    }

    return next();
  };
};
