import * as categoryService from "../services/categoryService.js";

export const getCategories = async (_req, res, next) => {
  try {
    const categories = await categoryService.listCategories();
    return res.json({ success: true, data: categories });
  } catch (error) {
    return next(error);
  }
};

export const getCategoryById = async (req, res, next) => {
  try {
    const category = await categoryService.getCategoryById(req.params.id);
    return res.json({ success: true, data: category });
  } catch (error) {
    return next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const category = await categoryService.createCategory(req.body);
    return res.status(201).json({ success: true, message: "category created", data: category });
  } catch (error) {
    return next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const category = await categoryService.updateCategory(req.params.id, req.body);
    return res.json({ success: true, message: "category updated", data: category });
  } catch (error) {
    return next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    await categoryService.deleteCategory(req.params.id);
    return res.json({ success: true, message: "category deleted" });
  } catch (error) {
    return next(error);
  }
};
