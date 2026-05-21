import { loginUser, registerUser } from "../services/authService.js";
import { isApiRequest } from "../utils/isApiRequest.js";
import { toHttpError } from "../utils/httpError.js";

const renderAuthPage = (res, page, options = {}) => {
  return res.render(`pages/customer/${page}`, {
    title: page === "login" ? "Login" : "Register",
    layoutType: "main",
    head: '<link rel="stylesheet" href="/css/pages/auth.css">',
    ...options,
  });
};

const getRedirectPathByRole = (role) => {
  if (role === "admin") return "/admin/dashboard";
  if (role === "staff") return "/staff/dashboard";
  return "/menu";
};

export const register = async (req, res, next) => {
  try {
    const user = await registerUser(req.body);

    if (isApiRequest(req)) {
      return res.status(201).json({ success: true, message: "register success", user });
    }

    return res.redirect("/login?registered=1");
  } catch (error) {
    if (!isApiRequest(req)) {
      return renderAuthPage(res, "register", {
        error: error.message || "Gagal mendaftar",
        errorMessage: error.message || "Gagal mendaftar",
      });
    }

    return next(toHttpError(error));
  }
};

export const login = async (req, res, next) => {
  try {
    const user = await loginUser(req.body);

    req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        return next(regenerateError);
      }

      req.session.user = user;

      return req.session.save((saveError) => {
        if (saveError) {
          return next(saveError);
        }

        if (isApiRequest(req)) {
          return res.json({ success: true, message: "login success", user });
        }

        return res.redirect(getRedirectPathByRole(user.role));
      });
    });
  } catch (error) {
    if (!isApiRequest(req)) {
      return renderAuthPage(res, "login", {
        error: error.message || "Login gagal",
        errorMessage: error.message || "Login gagal",
      });
    }

    return next(toHttpError(error));
  }
};

export const logout = async (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie("coffee.sid", { path: "/" });

    if (isApiRequest(req)) {
      return res.json({ success: true, message: "Logout success" });
    }

    return res.redirect("/login");
  });
};

export const me = async (req, res) => {
  return res.json({
    success: true,
    user: req.user,
  });
};
