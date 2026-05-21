import bcrypt from "bcryptjs";
import { User } from "../models/index.js";

export const registerUser = async ({ name, email, password, confirmPassword }) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!name || !normalizedEmail || !password) {
    throw new Error("name, email, and password are required");
  }

  if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
    throw new Error("password confirmation does not match");
  }

  if (String(password).length < 8) {
    throw new Error("password must be at least 8 characters");
  }

  const existing = await User.findOne({ where: { email: normalizedEmail } });
  if (existing) {
    throw new Error("email already registered");
  }

  const hashedPassword = await bcrypt.hash(String(password), 10);
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: "customer",
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!normalizedEmail || !password) {
    throw new Error("email and password are required");
  }

  const user = await User.findOne({ where: { email: normalizedEmail } });
  if (!user) {
    throw new Error("invalid email or password");
  }

  const match = await bcrypt.compare(String(password), user.password);
  if (!match) {
    throw new Error("invalid email or password");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
};
