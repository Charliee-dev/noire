const mongoose = require("mongoose");

/**
 * A cart stores only what the customer chose. Names, prices and images
 * are always read from the product at pricing time, never stored here.
 */
const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  colour: { type: String, required: true },
  size: { type: String, required: true },
  qty: { type: Number, required: true, min: 1 },
});

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  // A save fails if the bag changed since it was read; routes/cart.js then retries.
  { timestamps: true, optimisticConcurrency: true }
);

module.exports = mongoose.model("Cart", cartSchema);
