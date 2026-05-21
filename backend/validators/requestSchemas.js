const idSchema = {
  type: "integer",
  required: true,
  min: 1,
};

export const authRegisterSchema = {
  name: { type: "string", required: true, minLength: 2, maxLength: 100 },
  email: { type: "string", required: true, email: true, maxLength: 150, lowercase: true },
  password: { type: "string", required: true, minLength: 8, maxLength: 128 },
  confirmPassword: { type: "string", required: false, minLength: 8, maxLength: 128 },
};

export const authLoginSchema = {
  email: { type: "string", required: true, email: true, maxLength: 150, lowercase: true },
  password: { type: "string", required: true, minLength: 8, maxLength: 128 },
};

export const productCreateSchema = {
  name: { type: "string", required: true, minLength: 3, maxLength: 150 },
  description: { type: "string", required: false, maxLength: 500, nullable: true },
  price: { type: "number", required: true, min: 0.01 },
  stock: { type: "integer", required: true, min: 0 },
  categoryId: { type: "integer", required: true, min: 1 },
  imageUrl: { type: "string", required: false, maxLength: 2048, nullable: true },
  isActive: { type: "boolean", required: false },
};

export const productUpdateSchema = {
  name: { type: "string", required: false, minLength: 3, maxLength: 150 },
  description: { type: "string", required: false, maxLength: 500, nullable: true },
  price: { type: "number", required: false, min: 0.01 },
  stock: { type: "integer", required: false, min: 0 },
  categoryId: { type: "integer", required: false, min: 1 },
  imageUrl: { type: "string", required: false, maxLength: 2048, nullable: true },
  isActive: { type: "boolean", required: false },
};

export const productListQuerySchema = {
  categoryId: { type: "integer", required: false, min: 1 },
  search: { type: "string", required: false, maxLength: 100 },
};

export const categorySchema = {
  name: { type: "string", required: true, minLength: 2, maxLength: 100 },
};

export const cartAddSchema = {
  productId: { type: "integer", required: true, min: 1 },
  quantity: { type: "integer", required: true, min: 1, max: 1000 },
};

export const cartUpdateSchema = {
  quantity: { type: "integer", required: true, min: 1, max: 1000 },
};

export const orderCreateSchema = {
  orderType: {
    type: "string",
    required: true,
    enum: ["dine-in", "takeaway"],
    lowercase: true,
  },
  notes: { type: "string", required: false, maxLength: 500, nullable: true },
};

export const orderStatusSchema = {
  status: {
    type: "string",
    required: true,
    enum: ["pending", "paid", "processing", "ready", "completed", "cancelled"],
    lowercase: true,
  },
};

export const paymentCreateSchema = {
  orderId: { type: "integer", required: true, min: 1 },
  method: {
    type: "string",
    required: true,
    enum: ["cash", "qris_manual", "midtrans"],
    lowercase: true,
  },
  transactionId: { type: "string", required: false, maxLength: 100, nullable: true },
};

export const paymentWebhookSchema = {
  order_id: { type: "string", required: true, maxLength: 100 },
  status_code: { type: "string", required: true, maxLength: 10 },
  gross_amount: { type: "string", required: true, maxLength: 30 },
  transaction_status: { type: "string", required: true, maxLength: 30 },
  signature_key: { type: "string", required: true, minLength: 64, maxLength: 200 },
  transaction_id: { type: "string", required: false, maxLength: 100 },
  fraud_status: { type: "string", required: false, maxLength: 30 },
  payment_type: { type: "string", required: false, maxLength: 50 },
};

export const userRoleSchema = {
  role: {
    type: "string",
    required: true,
    enum: ["admin", "staff", "customer"],
    lowercase: true,
  },
};

export const idParamSchema = {
  id: idSchema,
};

export const itemIdParamSchema = {
  itemId: idSchema,
};

export const statusQuerySchema = {
  status: {
    type: "string",
    required: false,
    enum: ["all", "pending", "paid", "processing", "ready", "completed", "cancelled"],
    lowercase: true,
  },
};

export const orderLookupQuerySchema = {
  orderId: { type: "integer", required: false, min: 1 },
};
