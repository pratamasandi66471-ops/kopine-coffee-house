import express from "express";
import {
  addToCart,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../controllers/cartController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import { cartAddSchema, cartUpdateSchema, itemIdParamSchema } from "../validators/requestSchemas.js";

const router = express.Router();

router.use(authMiddleware, allowRoles("customer"));
router.get("/", getCart);
router.post(
  "/add",
  validateRequest({
    source: "body",
    fields: cartAddSchema,
  }),
  addToCart,
);
router.patch(
  "/item/:itemId",
  validateRequest({
    source: "params",
    fields: itemIdParamSchema,
  }),
  validateRequest({
    source: "body",
    fields: cartUpdateSchema,
  }),
  updateCartItem,
);
router.delete(
  "/item/:itemId",
  validateRequest({
    source: "params",
    fields: itemIdParamSchema,
  }),
  removeCartItem,
);
router.delete("/clear", clearCart);

export default router;
