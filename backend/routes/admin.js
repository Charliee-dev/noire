const express = require("express");
const Product = require("../models/Product");
const Order = require("../models/Order");
const ContactMessage = require("../models/ContactMessage");
const { createValidator } = require("../lib/validate");
const { badRequest, notFound, conflict } = require("../lib/httpError");

/** Orders only move forward through fulfilment. */
const NEXT_STATUS = { Paid: "Shipped", Shipped: "Delivered" };

/**
 * Only these product fields can be written by the admin panel; anything
 * else in the request body is ignored (no mass assignment).
 */
function readProduct(body, { partial }) {
  const v = createValidator();
  const out = {};
  const has = (key) => body?.[key] !== undefined;

  if (!partial || has("name")) out.name = v.string(body?.name, "name", { max: 120, label: "Name" });
  if (!partial || has("slug")) out.slug = v.slug(body?.slug);
  if (!partial || has("category")) out.category = v.oneOf(body?.category, "category", Product.CATEGORIES, "Category");
  if (!partial || has("price")) out.price = v.integer(body?.price, "price", { min: 0, max: 500000, label: "Price" });
  if (has("description")) out.description = v.string(body.description, "description", { max: 2000, optional: true }) ?? "";
  if (has("material")) out.material = v.string(body.material, "material", { max: 200, optional: true }) ?? "";
  if (has("care")) out.care = v.string(body.care, "care", { max: 400, optional: true }) ?? "";
  if (has("isNewArrival")) out.isNewArrival = body.isNewArrival === true;
  if (has("active")) out.active = body.active !== false;
  if (has("details")) out.details = Array.isArray(body.details) ? body.details.filter((d) => typeof d === "string").slice(0, 12) : [];
  if (!partial || has("colours")) out.colours = body?.colours;
  if (!partial || has("sizes")) out.sizes = body?.sizes;
  if (has("inventory")) out.inventory = body.inventory;

  v.collect();
  return out;
}

module.exports = function adminRoutes({ requireAuth, requireAdmin }) {
  const router = express.Router();
  router.use(requireAuth, requireAdmin);

  // ---- Products ----
  router.get("/products", async (req, res) => {
    res.json({ success: true, data: await Product.find().sort({ sortOrder: 1, createdAt: 1 }) });
  });

  router.post("/products", async (req, res) => {
    const data = readProduct(req.body, { partial: false });
    try {
      const product = await Product.create(data);
      res.status(201).json({ success: true, data: product });
    } catch (err) {
      if (err?.code === 11000) throw conflict("A product with this slug already exists.");
      if (err?.name === "ValidationError") throw badRequest("Product data is invalid.", mapValidation(err));
      throw err;
    }
  });

  router.patch("/products/:id", async (req, res) => {
    const data = readProduct(req.body, { partial: true });
    const product = await Product.findById(req.params.id);
    if (!product) throw notFound("Product not found.");
    product.set(data);
    try {
      await product.save();
    } catch (err) {
      if (err?.code === 11000) throw conflict("A product with this slug already exists.");
      if (err?.name === "ValidationError") throw badRequest("Product data is invalid.", mapValidation(err));
      throw err;
    }
    res.json({ success: true, data: product });
  });

  /** Archives rather than deletes, so past orders and saved lists keep working. */
  router.delete("/products/:id", async (req, res) => {
    const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { returnDocument: "after" });
    if (!product) throw notFound("Product not found.");
    res.json({ success: true, data: product });
  });

  // ---- Orders ----
  router.get("/orders", async (req, res) => {
    const filter = req.query.paid === "false" ? { paid: false } : { paid: true };
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, data: orders });
  });

  router.patch("/orders/:id/status", async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw notFound("Order not found.");
    const next = NEXT_STATUS[order.status];
    if (!next || req.body?.status !== next) {
      throw badRequest(next ? `This order can only move to ${next}.` : `A ${order.status.toLowerCase()} order can't change status.`);
    }
    order.setStatus(next);
    await order.save();
    res.json({ success: true, data: order });
  });

  // ---- Contact messages ----
  router.get("/messages", async (req, res) => {
    res.json({ success: true, data: await ContactMessage.find().sort({ createdAt: -1 }).limit(200) });
  });

  return router;
};

function mapValidation(err) {
  return Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]));
}
