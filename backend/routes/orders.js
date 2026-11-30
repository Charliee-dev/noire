const express = require("express");
const Order = require("../models/Order");
const { notFound } = require("../lib/httpError");

module.exports = function orderRoutes({ requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  /** The customer's paid orders, newest first. Unpaid checkout attempts are not orders yet. */
  router.get("/", async (req, res) => {
    const orders = await Order.find({ user: req.user._id, paid: true }).sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  });

  router.get("/:id", async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw notFound("Order not found.");
    res.json({ success: true, data: order });
  });

  return router;
};
