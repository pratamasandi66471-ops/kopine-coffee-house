import * as orderService from "../services/orderService.js";

export const createOrder = async (req, res, next) => {
  try {
    const order = await orderService.createOrderFromCart(req.user.id, req.body);
    return res.status(201).json({ success: true, message: "order created", data: order });
  } catch (error) {
    return next(error);
  }
};

export const listOrders = async (req, res, next) => {
  try {
    const orders = await orderService.listOrders(req.user, {
      status: req.query.status,
    });

    return res.json({ success: true, data: orders });
  } catch (error) {
    return next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user);
    return res.json({ success: true, data: order });
  } catch (error) {
    return next(error);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await orderService.updateOrderStatus(
      req.params.id,
      String(req.body.status || "").trim(),
      req.user.role,
    );

    return res.json({ success: true, message: "order status updated", data: order });
  } catch (error) {
    return next(error);
  }
};
