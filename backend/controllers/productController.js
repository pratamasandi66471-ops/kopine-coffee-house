import * as productService from "../services/productService.js";

export const getProducts = async (req, res, next) => {
  try {
    const includeInactive = req.user?.role === "admin";
    const products = await productService.getAll({
      includeInactive,
      categoryId: req.query.categoryId,
      search: req.query.search,
    });

    return res.json({ success: true, data: products });
  } catch (error) {
    return next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const includeInactive = req.user?.role === "admin";
    const product = await productService.getById(req.params.id, { includeInactive });
    return res.json({ success: true, data: product });
  } catch (error) {
    return next(error);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    const product = await productService.create(req.body);
    return res.status(201).json({ success: true, message: "product created", data: product });
  } catch (error) {
    return next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.update(req.params.id, req.body);
    return res.json({ success: true, message: "product updated", data: product });
  } catch (error) {
    return next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    await productService.remove(req.params.id);
    return res.json({ success: true, message: "product deactivated" });
  } catch (error) {
    return next(error);
  }
};
