/**
 * Checkout in two steps, matching Razorpay's standard flow:
 *
 * 1. createPendingOrder: price the bag on the server, then create a
 *    Razorpay order for exactly that amount and save it as unpaid. The
 *    same bag in another tab reuses that order.
 * 2. confirmPayment: verify Razorpay's signature, mark the order paid
 *    exactly once (safe to retry), take the stock and empty those lines
 *    from the bag.
 */
const crypto = require("crypto");
const Cart = require("../models/Cart");
const Order = require("../models/Order");
const { priceItems } = require("./pricing");
const { decrementStock } = require("./inventory");
const { badRequest, conflict, notFound, badGateway } = require("../lib/httpError");

/** Unpaid orders are deleted after 7 days, so only recent ones are reused. */
const REUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The same items at the same prices always give the same key. */
function bagKeyFor(priced) {
  const lines = priced.lines.map((l) => [String(l.productId), l.colour, l.size, l.qty, l.unitPrice].join("|")).sort();
  return crypto.createHash("sha256").update(JSON.stringify([lines, priced.total, priced.currency])).digest("hex");
}

/**
 * Two tabs checking out the same bag share one Razorpay order, and Razorpay
 * accepts only one successful payment per order, so nobody pays twice.
 */
function reuseOpenOrder({ user, bagKey, address }) {
  return Order.findOneAndUpdate(
    { user: user._id, bagKey, paid: false },
    { $set: { shippingAddress: address } },
    { returnDocument: "after" }
  );
}

const withRazorpayOrder = (order) => ({
  order,
  razorpayOrder: { id: order.payment.orderId, amount: order.total * 100, currency: order.currency },
});

async function createPendingOrder({ user, address, razorpay }) {
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) throw badRequest("Your bag is empty.");

  const priced = await priceItems(cart.items);
  if (priced.hasIssues) {
    throw conflict("Some items in your bag have changed. Please review your bag.", {
      lines: priced.lines.filter((l) => l.issue).map(({ id, name, issue, available }) => ({ id, name, issue, available })),
    });
  }

  const bagKey = bagKeyFor(priced);
  await Order.updateMany(
    { user: user._id, bagKey, paid: false, createdAt: { $lte: new Date(Date.now() - REUSE_WINDOW_MS) } },
    { $unset: { bagKey: 1 } }
  );
  const open = await reuseOpenOrder({ user, bagKey, address });
  if (open) return withRazorpayOrder(open);

  const order = new Order({
    user: user._id,
    email: user.email,
    bagKey,
    items: priced.lines.map((l) => ({
      product: l.productId,
      slug: l.slug,
      name: l.name,
      colour: l.colour,
      colourName: l.colourName,
      size: l.size,
      qty: l.qty,
      unitPrice: l.unitPrice,
      lineTotal: l.lineTotal,
      image: l.image,
    })),
    subtotal: priced.subtotal,
    shipping: priced.shipping,
    total: priced.total,
    currency: priced.currency,
    shippingAddress: address,
    statusHistory: [{ status: "Placed" }],
  });

  const amount = priced.total * 100; // Razorpay works in paise
  let razorpayOrder;
  try {
    razorpayOrder = await razorpay.orders.create({
      amount,
      currency: priced.currency,
      receipt: order.id,
      notes: { orderId: order.id },
    });
  } catch (err) {
    console.error("Razorpay order creation failed:", err?.error?.description || err?.message);
    throw badGateway("The payment service is unavailable right now. Please try again in a moment.");
  }

  if (razorpayOrder.amount !== amount) {
    throw badGateway("The payment amount could not be confirmed. Please try again.");
  }

  // Saved only once Razorpay has accepted it, so every open order can be paid.
  order.payment.orderId = razorpayOrder.id;
  try {
    await order.save();
  } catch (err) {
    if (err?.code !== 11000) throw err;
    // Another tab got there at the same moment: use its order and drop ours.
    const winner = await reuseOpenOrder({ user, bagKey, address });
    if (!winner) throw conflict("Your bag was just paid for. Check your orders before paying again.");
    return withRazorpayOrder(winner);
  }

  return { order, razorpayOrder };
}

function isValidSignature({ orderId, paymentId, signature }, secret) {
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function confirmPayment({ user, orderId, paymentId, signature, secret }) {
  if (!isValidSignature({ orderId, paymentId, signature }, secret)) {
    throw badRequest("We couldn’t verify this payment. If you were charged, contact us with your order details.");
  }

  const order = await Order.findOne({ "payment.orderId": orderId, user: user._id });
  if (!order) throw notFound("Order not found.");
  if (order.paid) return order; // already confirmed: a retry or a double submit

  // Claim the order atomically so concurrent verifications can’t both process it.
  const now = new Date();
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, paid: false },
    {
      $set: { paid: true, paidAt: now, status: "Paid", "payment.paymentId": paymentId },
      $push: { statusHistory: { status: "Paid", at: now } },
    },
    { returnDocument: "after" }
  );
  if (!claimed) return Order.findById(order._id);

  const stock = await decrementStock(claimed.items);
  if (!stock.ok) {
    claimed.stockShortfall = true;
    await claimed.save();
  }

  // Remove the purchased lines from the bag; anything added since stays.
  // The version bump makes a bag edit in progress retry instead of restoring them.
  await Cart.updateOne(
    { user: user._id },
    {
      $pull: { items: { $or: claimed.items.map((i) => ({ product: i.product, colour: i.colour, size: i.size })) } },
      $inc: { __v: 1 },
    }
  );

  return claimed;
}

module.exports = { createPendingOrder, confirmPayment, isValidSignature };
