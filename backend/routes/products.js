const express = require("express");
const Product = require("../models/Product");
const { badRequest, notFound } = require("../lib/httpError");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = function productRoutes() {
  const router = express.Router();

  /** GET /api/products?category=shirts&q=linen */
  router.get("/", async (req, res) => {
    const filter = { active: true };
    const { category, q } = req.query;

    if (category !== undefined) {
      if (!Product.CATEGORIES.includes(category)) {
        throw badRequest(`Unknown category. Use one of: ${Product.CATEGORIES.join(", ")}.`);
      }
      filter.category = category;
    }
    if (typeof q === "string" && q.trim()) {
      const pattern = new RegExp(escapeRegex(q.trim().slice(0, 60)), "i");
      filter.$or = [{ name: pattern }, { material: pattern }, { "colours.name": pattern }];
    }

    const products = await Product.find(filter).sort({ sortOrder: 1, createdAt: 1 });
    res.json({ success: true, data: products });
  });

  /** GET /api/products/:idOrSlug */
  router.get("/:key", async (req, res) => {
    const { key } = req.params;
    const query = /^[a-f\d]{24}$/i.test(key) ? { _id: key } : { slug: key.toLowerCase() };
    const product = await Product.findOne({ ...query, active: true });
    if (!product) throw notFound("We couldn't find that product.");
    res.json({ success: true, data: product });
  });

  return router;
};
