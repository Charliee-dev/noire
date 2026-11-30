const express = require("express");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const commerce = require("../config/commerce");
const { priceItems } = require("../services/pricing");
const { createValidator } = require("../lib/validate");
const { conflict, notFound } = require("../lib/httpError");

const MAX_LINES = 30;

async function cartFor(user) {
  return (await Cart.findOne({ user: user._id })) || new Cart({ user: user._id, items: [] });
}

async function respond(res, cart, status = 200) {
  res.status(status).json({ success: true, data: await priceItems(cart.items) });
}

function sameLine(item, productId, colour, size) {
  return item.product.toString() === productId && item.colour === colour && item.size === size;
}

/** Validates a selection against the catalogue and returns the stock available for it. */
async function loadSelection(productId, colour, size) {
  const product = await Product.findOne({ _id: productId, active: true });
  if (!product) throw notFound("This product is no longer available.");
  if (!product.colourBySlug(colour) || !product.sizes.includes(size)) {
    throw notFound("That colour and size combination doesn't exist.");
  }
  return product.stockFor(colour, size);
}

function limitMessage(available) {
  if (available === 0) return "This size is sold out.";
  return available === 1 ? "Only 1 left in this size." : `Only ${available} left in this size.`;
}

module.exports = function cartRoutes({ requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => respond(res, await cartFor(req.user)));

  /** Adds a selection, merging with an identical line. Body: { productId, colour, size, qty } */
  router.post("/items", async (req, res) => {
    const v = createValidator();
    const productId = v.objectId(req.body?.productId, "productId", "Product");
    const colour = v.string(req.body?.colour, "colour", { max: 40, label: "Colour" });
    const size = v.string(req.body?.size, "size", { max: 10, label: "Size" });
    const qty = v.integer(req.body?.qty ?? 1, "qty", { min: 1, max: commerce.maxQuantityPerLine, label: "Quantity" });
    v.collect();

    const available = await loadSelection(productId, colour, size);
    const cart = await cartFor(req.user);
    const existing = cart.items.find((i) => sameLine(i, productId, colour, size));
    const nextQty = (existing?.qty || 0) + qty;

    if (nextQty > available) throw conflict(limitMessage(available), { available });
    if (nextQty > commerce.maxQuantityPerLine) {
      throw conflict(`You can add up to ${commerce.maxQuantityPerLine} of one item.`);
    }
    if (!existing && cart.items.length >= MAX_LINES) throw conflict("Your bag is full.");

    if (existing) existing.qty = nextQty;
    else cart.items.push({ product: productId, colour, size, qty });

    await cart.save();
    await respond(res, cart, existing ? 200 : 201);
  });

  /** Sets the quantity of a line. Body: { qty } */
  router.patch("/items/:itemId", async (req, res) => {
    const v = createValidator();
    const qty = v.integer(req.body?.qty, "qty", { min: 1, max: commerce.maxQuantityPerLine, label: "Quantity" });
    v.collect();

    const cart = await cartFor(req.user);
    const item = cart.items.id(req.params.itemId);
    if (!item) throw notFound("That item is no longer in your bag.");

    const available = await loadSelection(item.product.toString(), item.colour, item.size);
    if (qty > available) throw conflict(limitMessage(available), { available });

    item.qty = qty;
    await cart.save();
    await respond(res, cart);
  });

  router.delete("/items/:itemId", async (req, res) => {
    const cart = await cartFor(req.user);
    const item = cart.items.id(req.params.itemId);
    if (item) {
      item.deleteOne();
      await cart.save();
    }
    await respond(res, cart);
  });

  /**
   * Merges a bag built while signed out into the account. Lines that no
   * longer exist are skipped and quantities are capped at the stock left,
   * so signing in never fails because of an old guest bag.
   */
  router.post("/merge", async (req, res) => {
    const incoming = Array.isArray(req.body?.items) ? req.body.items.slice(0, MAX_LINES) : [];
    const cart = await cartFor(req.user);

    for (const raw of incoming) {
      const v = createValidator();
      const productId = v.objectId(raw?.productId, "productId");
      const colour = v.string(raw?.colour, "colour", { max: 40 });
      const size = v.string(raw?.size, "size", { max: 10 });
      const qty = v.integer(raw?.qty, "qty", { min: 1, max: commerce.maxQuantityPerLine });
      try {
        v.collect();
        const available = await loadSelection(productId, colour, size);
        const existing = cart.items.find((i) => sameLine(i, productId, colour, size));
        const target = Math.min((existing?.qty || 0) + qty, available, commerce.maxQuantityPerLine);
        if (target < 1) continue;
        if (existing) existing.qty = target;
        else if (cart.items.length < MAX_LINES) cart.items.push({ product: productId, colour, size, qty: target });
      } catch {
        // Skip lines that are malformed or no longer sold.
      }
    }

    await cart.save();
    await respond(res, cart);
  });

  return router;
};
