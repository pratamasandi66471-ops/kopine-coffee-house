import * as cartService from "../services/cartService.js";

export const getCart = async (req, res, next) => {
  try {
    const cart = await cartService.getCartByUser(req.user.id);
    return res.json({ success: true, data: cart });
  } catch (error) {
    return next(error);
  }
};

export const addToCart = async (req, res, next) => {
  try {
    const cart = await cartService.addToCart(req.user.id, req.body);
    return res.status(201).json({ success: true, message: "item added to cart", data: cart });
  } catch (error) {
    return next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  try {
    const cart = await cartService.updateCartItem(req.user.id, req.params.itemId, req.body);
    return res.json({ success: true, message: "cart item updated", data: cart });
  } catch (error) {
    return next(error);
  }
};

export const removeCartItem = async (req, res, next) => {
  try {
    const cart = await cartService.removeCartItem(req.user.id, req.params.itemId);
    return res.json({ success: true, message: "cart item removed", data: cart });
  } catch (error) {
    return next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    await cartService.clearCart(req.user.id);
    const cart = await cartService.getCartByUser(req.user.id);
    return res.json({ success: true, message: "cart cleared", data: cart });
  } catch (error) {
    return next(error);
  }
};
