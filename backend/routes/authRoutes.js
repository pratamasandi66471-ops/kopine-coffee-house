import express from "express";
import { login, logout, me, register } from "../controllers/authController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import { authLoginSchema, authRegisterSchema } from "../validators/requestSchemas.js";

const router = express.Router();

router.post(
  "/register",
  validateRequest({
    source: "body",
    fields: authRegisterSchema,
    mode: "auto",
    redirectTo: "/register",
    after: ({ data }) => {
      if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
        throw new Error("password confirmation does not match");
      }
    },
  }),
  register,
);
router.post(
  "/login",
  validateRequest({
    source: "body",
    fields: authLoginSchema,
    mode: "auto",
    redirectTo: "/login",
  }),
  login,
);
router.post("/logout", authMiddleware, logout);
router.get("/me", authMiddleware, me);

export default router;
