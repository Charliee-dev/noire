/**
 * Local development server with a throwaway in-memory database.
 *
 *   npm run dev:memory
 *
 * Seeds the catalogue plus two local-only accounts (printed on start).
 * Payments use real Razorpay test keys from backend/.env when present;
 * without them, checkout stops with a clear error instead of pretending.
 * Never used in production.
 */
const path = require("path");
const backendDir = path.resolve(__dirname, "..");
// Use the MongoDB binary the test suite already cached, whatever folder npm was launched
// from (npm's INIT_CWD would otherwise point the library at a new, empty cache).
process.env.MONGOMS_DOWNLOAD_DIR ||= path.join(backendDir, "node_modules", ".cache", "mongodb-memory-server");

require("dotenv").config({ path: path.join(backendDir, ".env") });
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../app");
const Product = require("../models/Product");
const User = require("../models/User");
const catalogue = require("../data/catalogue");

const DEMO_PASSWORD = "localdemo1"; // in-memory accounts only; discarded when the process exits

async function main() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Product.insertMany(catalogue);

  const users = {};
  for (const [email, name, role] of [["customer@noire.test", "Arjun Mehta", "user"], ["admin@noire.test", "NOIRE Admin", "admin"]]) {
    const user = new User({ email, name, role });
    await user.setPassword(DEMO_PASSWORD);
    await user.save();
    users[role] = user;
  }
  await seedLocalOrders(users.user);

  const hasKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const razorpay = hasKeys
    ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
    : { orders: { create: async () => { throw new Error("Razorpay test keys are not configured locally"); } } };

  const env = {
    port: 5001,
    jwtSecret: "local-development-secret-not-used-anywhere-else",
    jwtExpiresIn: "1d",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || "rzp_test_not_configured",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "not-configured",
    allowedOrigins: ["http://localhost:5500", "http://127.0.0.1:5500"],
  };

  createApp({ env, razorpay }).listen(env.port, () => {
    console.log(`NOIRE dev API on http://localhost:${env.port} (in-memory database)`);
    console.log(`Local accounts: customer@noire.test / admin@noire.test, password: ${DEMO_PASSWORD}`);
    console.log(hasKeys ? "Razorpay: test keys loaded" : "Razorpay: no keys, checkout will stop at payment");
  });
}

/**
 * Two past orders for the local customer, priced from the real catalogue,
 * so the account, order and admin screens can be checked without a payment.
 */
async function seedLocalOrders(user) {
  const Order = require("../models/Order");
  const { shippingFor } = require("../services/pricing");
  const address = { name: "Arjun Mehta", phone: "+91 98765 43210", line1: "14 Hill Road, Bandra West", city: "Mumbai", state: "Maharashtra", postalCode: "400050" };
  const fixtures = [
    { daysAgo: 18, status: "Delivered", lines: [["linen-utility-shirt", "ecru", "L", 1]] },
    { daysAgo: 3, status: "Paid", lines: [["tailored-sport-coat", "rust", "L", 1], ["unstructured-wool-blazer", "brown", "L", 1]] },
  ];
  for (const f of fixtures) {
    const items = [];
    for (const [slug, colour, size, qty] of f.lines) {
      const p = await Product.findOne({ slug });
      const c = p.colourBySlug(colour);
      items.push({ product: p._id, slug, name: p.name, colour, colourName: c.name, size, qty, unitPrice: p.price, lineTotal: p.price * qty, image: c.image });
    }
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const placed = new Date(Date.now() - f.daysAgo * 86400000);
    const history = ["Placed", "Paid", "Shipped", "Delivered"].slice(0, ["Placed", "Paid", "Shipped", "Delivered"].indexOf(f.status) + 1)
      .map((status, i) => ({ status, at: new Date(placed.getTime() + i * (i < 2 ? 60000 : 2 * 86400000)) }));
    await Order.create({
      user: user._id, email: user.email, items, subtotal, shipping: shippingFor(subtotal), total: subtotal + shippingFor(subtotal),
      shippingAddress: address, status: f.status, statusHistory: history, paid: true, paidAt: history[1].at,
      payment: { orderId: `order_local_${f.daysAgo}`, paymentId: `pay_local_${f.daysAgo}` }, createdAt: placed,
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
