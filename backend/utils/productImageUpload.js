import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PRODUCT_IMAGE_WEB_PREFIX = "/uploads/products/";
export const PRODUCT_UPLOAD_DIR = path.resolve(__dirname, "../../public/uploads/products");
const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const normalizeWebPath = (value) => String(value || "").trim().replace(/\\/g, "/");

export const isSafeProductImagePath = (relativePath) => {
  const normalized = normalizeWebPath(relativePath);

  if (!normalized.startsWith(PRODUCT_IMAGE_WEB_PREFIX)) {
    return false;
  }

  if (normalized.includes("..")) {
    return false;
  }

  const fileName = normalized.slice(PRODUCT_IMAGE_WEB_PREFIX.length);
  if (!fileName || fileName.includes("/") || fileName.includes("\\")) {
    return false;
  }

  const extension = path.extname(fileName).toLowerCase();
  return ALLOWED_IMAGE_EXTENSIONS.has(extension);
};

export const getPublicUploadPath = (relativePath) => {
  if (!isSafeProductImagePath(relativePath)) {
    return null;
  }

  const normalized = normalizeWebPath(relativePath).replace(/^\//, "");
  const absolutePath = path.resolve(__dirname, "../../public", normalized);
  const resolvedUploadRoot = path.resolve(PRODUCT_UPLOAD_DIR);

  if (!absolutePath.startsWith(`${resolvedUploadRoot}${path.sep}`) && absolutePath !== resolvedUploadRoot) {
    return null;
  }

  return absolutePath;
};

export const deleteUploadedFile = async (filePath) => {
  if (!filePath) {
    return false;
  }

  const absolutePath = path.isAbsolute(filePath) ? filePath : getPublicUploadPath(filePath);
  if (!absolutePath) {
    return false;
  }

  const resolvedUploadRoot = path.resolve(PRODUCT_UPLOAD_DIR);
  const resolvedTarget = path.resolve(absolutePath);

  if (!resolvedTarget.startsWith(`${resolvedUploadRoot}${path.sep}`)) {
    return false;
  }

  try {
    await fs.unlink(resolvedTarget);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") {
      return false;
    }
    throw error;
  }
};
