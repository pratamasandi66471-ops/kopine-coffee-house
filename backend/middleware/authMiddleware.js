import { isApiRequest } from "../utils/isApiRequest.js";

export const authMiddleware = (req, res, next) => {
  const sessionUser = req.session?.user || null;

  if (!sessionUser) {
    if (isApiRequest(req)) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    return res.redirect("/login");
  }

  req.user = sessionUser;
  res.locals.currentUser = sessionUser;
  return next();
};
