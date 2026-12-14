const mongoose = require("mongoose");

// "polos-knits" is kept so products archived from the v2 catalogue still validate.
const CATEGORIES = ["shirts", "tailoring", "trousers", "polos-knits"];

const colourSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    hex: { type: String, required: true, match: /^#[0-9A-F]{6}$/i },
    image: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const inventorySchema = new mongoose.Schema(
  {
    colour: { type: String, required: true },
    size: { type: String, required: true },
    qty: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, enum: CATEGORIES },
    price: { type: Number, required: true, min: 0, validate: Number.isInteger },
    description: { type: String, default: "", maxlength: 2000 },
    details: { type: [String], default: [] },
    material: { type: String, default: "" },
    care: { type: String, default: "" },
    isNewArrival: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    colours: { type: [colourSchema], validate: (v) => v.length > 0 },
    sizes: { type: [String], validate: (v) => v.length > 0 },
    inventory: { type: [inventorySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

productSchema.virtual("image").get(function image() {
  return this.colours?.[0]?.image;
});

productSchema.virtual("stock").get(function stock() {
  return (this.inventory || []).reduce((sum, row) => sum + row.qty, 0);
});

productSchema.methods.stockFor = function stockFor(colour, size) {
  return this.inventory.find((row) => row.colour === colour && row.size === size)?.qty ?? 0;
};

productSchema.methods.colourBySlug = function colourBySlug(slug) {
  return this.colours.find((c) => c.slug === slug);
};

productSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model("Product", productSchema);
