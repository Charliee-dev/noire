const mongoose = require("mongoose");

/** Delivery address, embedded in users (saved default) and orders (snapshot). */
const addressSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true, maxlength: 120 },
    line2: { type: String, trim: true, maxlength: 120 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    state: { type: String, required: true, trim: true, maxlength: 60 },
    postalCode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
    country: { type: String, default: "IN", immutable: true },
  },
  { _id: false }
);

module.exports = addressSchema;
