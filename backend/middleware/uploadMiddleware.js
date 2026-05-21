import multer from "multer";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PRODUCT_UPLOAD_DIR } from "../utils/productImageUpload.js";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, PRODUCT_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : ".jpg";
    const uniqueName = `product-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
    cb(null, uniqueName);
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || "").toLowerCase();
    const extension = path.extname(file.originalname || "").toLowerCase();

    if (ALLOWED_MIME_TYPES.has(mime) && ALLOWED_EXTENSIONS.has(extension)) {
      cb(null, true);
    } else {
      const error = new Error("Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.");
      error.code = "INVALID_IMAGE_TYPE";
      cb(error);
    }
  },
});
