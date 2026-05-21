import express from "express";
import { createPayment, paymentWebhook } from "../controllers/paymentController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import { paymentCreateSchema, paymentWebhookSchema } from "../validators/requestSchemas.js";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  allowRoles("customer", "admin"),
  validateRequest({
    source: "body",
    fields: paymentCreateSchema,
  }),
  createPayment,
);
router.post(
  "/webhook",
  validateRequest({
    source: "body",
    fields: paymentWebhookSchema,
    allowUnknown: true,
    mode: "api",
  }),
  paymentWebhook,
);

export default router;
