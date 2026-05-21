import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  updateCategory,
} from "../controllers/categoryController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import { categorySchema, idParamSchema } from "../validators/requestSchemas.js";

const router = express.Router();

router.get("/", getCategories);
router.get(
  "/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  getCategoryById,
);
router.post(
  "/",
  authMiddleware,
  allowRoles("admin"),
  validateRequest({
    source: "body",
    fields: categorySchema,
  }),
  createCategory,
);
router.put(
  "/:id",
  authMiddleware,
  allowRoles("admin"),
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  validateRequest({
    source: "body",
    fields: categorySchema,
  }),
  updateCategory,
);
router.delete(
  "/:id",
  authMiddleware,
  allowRoles("admin"),
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  deleteCategory,
);

export default router;
