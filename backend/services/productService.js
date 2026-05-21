import { Op } from "sequelize";
import { Category, Product } from "../models/index.js";
import { parseBoolean } from "../utils/parseBoolean.js";
import { sanitizeImageUrl } from "../utils/sanitizeImageUrl.js";
import { isSafeProductImagePath } from "../utils/productImageUpload.js";

const toNumber = (value) => Number.parseFloat(value);

export const getAll = async ({ includeInactive = false, categoryId, search, sort = "newest" } = {}) => {
 const ProductModel = includeInactive ? Product.scope(null) : Product;

  const where = {};

  if (!includeInactive) {
    where.isActive = true;
  }

  if (categoryId) {
    where.categoryId = Number(categoryId);
  }

  const keyword = String(search || "").trim();
  if (keyword) {
    where.name = {
      [Op.like]: `%${keyword}%`,
    };
  }

  let order = [["createdAt", "DESC"]];
  if (sort === "price_asc") {
    order = [
      ["price", "ASC"],
      ["createdAt", "DESC"],
    ];
  } else if (sort === "price_desc") {
    order = [
      ["price", "DESC"],
      ["createdAt", "DESC"],
    ];
  }

  return Product.findAll({
    where,
    include: [{ model: Category, as: "category" }],
    order,
  });
};

export const getById = async (id, { includeInactive = false } = {}) => {
   const productId = Number(id);

   console.log("GET PRODUCT DEBUG:", {
     rawId: id,
     productId,
     includeInactive,
   });

   const rawProduct = await Product.scope(null).findByPk(productId, {
     raw: true,
   });

   console.log("RAW PRODUCT:", rawProduct);

  const ProductModel = includeInactive ? Product.scope(null) : Product;

  const where = { id: Number(id) };
  if (!includeInactive) {
    where.isActive = true;
  }

  console.log("FINAL WHERE:", where);

  const product = await Product.scope(null).findByPk(productId, {
    include: [
      {
        model: Category,
        as: "category",
        required: false,
      },
    ],
  });

  if (!product) {
    throw new Error("product not found");
  }

  return product;
};

const validateImageUrl = (raw) => {
  if (raw === undefined) {
    return undefined;
  }

  const sanitized = sanitizeImageUrl(raw);
  if (raw && !sanitized && !isSafeProductImagePath(raw)) {
    throw new Error("invalid image URL");
  }

  if (isSafeProductImagePath(raw)) {
    return String(raw).trim().replace(/\\/g, "/");
  }

  return sanitized;
};

export const create = async (payload) => {
  const name = String(payload.name || "").trim();
  const price = toNumber(payload.price);
  const stock = Number.parseInt(payload.stock ?? "0", 10);

  if (!name) {
    throw new Error("product name is required");
  }
  if (Number.isNaN(price) || price <= 0) {
    throw new Error("price must be greater than zero");
  }
  if (Number.isNaN(stock) || stock < 0) {
    throw new Error("stock must be zero or more");
  }

  if (payload.categoryId) {
    const category = await Category.findByPk(Number(payload.categoryId));
    if (!category) {
      throw new Error("category not found");
    }
  }

  const product = await Product.create({
    name,
    description: payload.description ? String(payload.description).trim() : null,
    price,
    stock,
    categoryId: payload.categoryId ? Number(payload.categoryId) : null,
    imageUrl: validateImageUrl(payload.imageUrl) || null,
    isActive: payload.isActive === undefined ? true : parseBoolean(payload.isActive),
  });

  return getById(product.id, { includeInactive: true });
};

export const update = async (id, payload) => {
  const product = await getById(id, { includeInactive: true });

  if (payload.name !== undefined) {
    const name = String(payload.name || "").trim();
    if (!name) throw new Error("product name cannot be empty");
    product.name = name;
  }

  if (payload.description !== undefined) {
    product.description = payload.description ? String(payload.description).trim() : null;
  }

  if (payload.price !== undefined) {
    const price = toNumber(payload.price);
    if (Number.isNaN(price) || price <= 0) {
      throw new Error("price must be greater than zero");
    }
    product.price = price;
  }

  if (payload.stock !== undefined) {
    const stock = Number.parseInt(payload.stock, 10);
    if (Number.isNaN(stock) || stock < 0) {
      throw new Error("stock must be zero or more");
    }
    product.stock = stock;
  }

  if (payload.categoryId !== undefined) {
    if (payload.categoryId === null || payload.categoryId === "") {
      product.categoryId = null;
    } else {
      const category = await Category.findByPk(Number(payload.categoryId));
      if (!category) throw new Error("category not found");
      product.categoryId = Number(payload.categoryId);
    }
  }

  if (payload.imageUrl !== undefined) {
    product.imageUrl = validateImageUrl(payload.imageUrl);
  }

  if (payload.isActive !== undefined) {
    product.isActive = parseBoolean(payload.isActive);
  }

  await product.save();
  return getById(product.id, { includeInactive: true });
};

export const remove = async (id) => {

   console.log("REMOVE PRODUCT ID:", id);
  
  const product = await getById(id, { includeInactive: true });

  console.log("FOUND PRODUCT:", product?.id);

  product.isActive = false;
  await product.save();
  return { success: true };
};
