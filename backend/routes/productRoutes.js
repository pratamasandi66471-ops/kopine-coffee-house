import express from "express";
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from "../controllers/productController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { validateRequest } from "../middleware/requestValidator.js";
import {
  idParamSchema,
  productCreateSchema,
  productListQuerySchema,
  productUpdateSchema,
} from "../validators/requestSchemas.js";

const router = express.Router();

router.get(
  "/",
  validateRequest({
    source: "query",
    fields: productListQuerySchema,
  }),
  getProducts,
);
router.get(
  "/:id",
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  getProductById,
);
router.post(
  "/",
  authMiddleware,
  allowRoles("admin"),
  validateRequest({
    source: "body",
    fields: productCreateSchema,
  }),
  createProduct,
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
    fields: productUpdateSchema,
    after: ({ data }) => {
      if (!Object.keys(data).length) {
        throw new Error("at least one product field is required");
      }
    },
  }),
  updateProduct,
);
router.delete(
  "/:id",
  authMiddleware,
  allowRoles("admin"),
  validateRequest({
    source: "params",
    fields: idParamSchema,
  }),
  deleteProduct,
);

export default router;
