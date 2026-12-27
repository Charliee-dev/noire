const mongoose = require("mongoose");
const addressSchema = require("./Address");

const STATUSES = ["Placed", "Paid", "Shipped", "Delivered"];

/** A priced snapshot of a bag line at the moment the order was created. */
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    slug: String,
    name: { type: String, required: true },
    colour: { type: String, required: true },
    colourName: String,
    size: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    image: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    email: { type: String, required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    shippingAddress: { type: addressSchema, required: true },
    status: { type: String, enum: STATUSES, default: "Placed" },
    statusHistory: [{ _id: false, status: { type: String, enum: STATUSES }, at: { type: Date, default: Date.now } }],
    // Identifies what is being bought, so a second tab reuses the same unpaid order.
    bagKey: String,
    paid: { type: Boolean, default: false, index: true },
    paidAt: Date,
    payment: {
      provider: { type: String, default: "razorpay" },
      orderId: { type: String, unique: true, sparse: true },
      paymentId: String,
    },
    // Set when payment succeeded but stock ran out in the meantime; needs a refund or restock.
    stockShortfall: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.bagKey;
        return ret;
      },
    },
  }
);

/** Short, human-friendly reference shown to customers, e.g. "#6F3A2C". */
orderSchema.virtual("number").get(function number() {
  return `#${this._id.toString().slice(-6).toUpperCase()}`;
});

orderSchema.methods.setStatus = function setStatus(status) {
  this.status = status;
  this.statusHistory.push({ status, at: new Date() });
};

orderSchema.statics.STATUSES = STATUSES;

/**
 * Checkout attempts that were never paid are deleted after 7 days by
 * MongoDB's TTL monitor. The partial filter means paid orders are never
 * touched. Mongoose builds this index when the server connects.
 */
const UNPAID_ORDER_TTL_SECONDS = 7 * 24 * 60 * 60;
orderSchema.index(
  { createdAt: 1 },
  { name: "unpaid_order_ttl", expireAfterSeconds: UNPAID_ORDER_TTL_SECONDS, partialFilterExpression: { paid: false } }
);

/** At most one open payment per customer for the same bag. */
orderSchema.index(
  { user: 1, bagKey: 1 },
  { name: "one_open_payment_per_bag", unique: true, partialFilterExpression: { paid: false, bagKey: { $exists: true } } }
);

module.exports = mongoose.model("Order", orderSchema);
module.exports.UNPAID_ORDER_TTL_SECONDS = UNPAID_ORDER_TTL_SECONDS;
