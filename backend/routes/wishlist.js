const express = require("express");
const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");
const { notFound } = require("../lib/httpError");

const summary = (p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  price: p.price,
  image: p.image,
  colours: p.colours.map(({ name, slug, hex }) => ({ name, slug, hex })),
  inStock: p.stock > 0,
});

module.exports = function wishlistRoutes({ requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  async function respond(res, userId, status = 200) {
    const list = await Wishlist.findOne({ user: userId }).populate({ path: "products", match: { active: true } });
    const products = (list?.products || []).filter(Boolean).map(summary);
    res.status(status).json({ success: true, data: products });
  }

  router.get("/", (req, res) => respond(res, req.user._id));

  router.put("/:productId", async (req, res) => {
    const product = await Product.findOne({ _id: req.params.productId, active: true });
    if (!product) throw notFound("This product is no longer available.");
    await Wishlist.updateOne({ user: req.user._id }, { $addToSet: { products: product._id } }, { upsert: true });
    await respond(res, req.user._id);
  });

  router.delete("/:productId", async (req, res) => {
    await Wishlist.updateOne({ user: req.user._id }, { $pull: { products: req.params.productId } });
    await respond(res, req.user._id);
  });

  return router;
};
