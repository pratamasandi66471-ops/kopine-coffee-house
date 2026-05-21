import { Category, Product } from "../models/index.js";

export const listCategories = async () => {
  return Category.findAll({
    order: [["name", "ASC"]],
  });
};

export const getCategoryById = async (id) => {
  const category = await Category.findByPk(id);
  if (!category) {
    throw new Error("category not found");
  }
  return category;
};

export const createCategory = async ({ name }) => {
  if (!name || !String(name).trim()) {
    throw new Error("category name is required");
  }

  return Category.create({ name: String(name).trim() });
};

export const updateCategory = async (id, { name }) => {
  const category = await getCategoryById(id);

  if (!name || !String(name).trim()) {
    throw new Error("category name is required");
  }

  category.name = String(name).trim();
  await category.save();
  return category;
};

export const deleteCategory = async (id) => {
  const category = await getCategoryById(id);

  const inUse = await Product.count({ where: { categoryId: category.id } });
  if (inUse > 0) {
    throw new Error("category is still used by products");
  }

  await category.destroy();
  return { success: true };
};
