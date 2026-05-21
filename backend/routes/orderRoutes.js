import express from "express";
import {
  createOrder,
  getOrderById,
  listOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import {
  idParamSchema,
  orderCreateSchema,
  orderStatusSchema,
  statusQuerySchema,
} from "../validators/requestSchemas.js";

const router = express.Router();

router.use(authMiddleware);
router.post(
  "/",
  allowRoles("customer"),
  validateRequest({
    source: "body",
    fields: orderCreateSchema,
  }),
  createOrder,
);
router.get(
  "/",
  validateRequest({
    source: "query",
    fields: statusQuerySchema,
  }),
  listOrders,
);
router.get(
  "/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  getOrderById,
);
router.patch(
  "/:id/status",
  allowRoles("staff", "admin"),
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  validateRequest({
    source: "body",
    fields: orderStatusSchema,
  }),
  updateOrderStatus,
);

export default router;
