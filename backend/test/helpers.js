/**
 * Test harness: an in-memory MongoDB, the real Express app, the real
 * catalogue and a stubbed Razorpay client that records the orders it
 * was asked to create. Signatures use a known test secret.
 */
const crypto = require("crypto");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../app");
const Product = require("../models/Product");
const User = require("../models/User");
const catalogue = require("../data/catalogue");

const env = Object.freeze({
  port: 0,
  jwtSecret: "test-secret-that-is-long-enough-for-hs256-signing",
  jwtExpiresIn: "1h",
  razorpayKeyId: "rzp_test_publickey",
  razorpayKeySecret: "test_razorpay_secret",
  allowedOrigins: ["http://localhost:5500"],
});

const ADDRESS = Object.freeze({
  name: "Arjun Mehta",
  phone: "9876543210",
  line1: "14 Hill Road, Bandra West",
  city: "Mumbai",
  state: "Maharashtra",
  postalCode: "400050",
});

function createFakeRazorpay() {
  const created = [];
  let failNext = false;
  return {
    created,
    failNextCall() {
      failNext = true;
    },
    orders: {
      async create(options) {
        if (failNext) {
          failNext = false;
          throw new Error("Razorpay unavailable");
        }
        const order = { id: `order_${crypto.randomBytes(7).toString("hex")}`, amount: options.amount, currency: options.currency };
        created.push({ ...order, receipt: options.receipt });
        return order;
      },
    },
  };
}

/** Starts MongoDB once per test file and returns helpers bound to a fresh app. */
async function startHarness({ rateLimits } = {}) {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));

  const razorpay = createFakeRazorpay();
  const app = createApp({
    env,
    razorpay,
    rateLimits: rateLimits || { auth: { limit: 10_000 }, contact: { limit: 10_000 }, payment: { limit: 10_000 } },
  });

  return {
    app,
    razorpay,
    api: () => request(app),
    /** Empties every collection and restores the full catalogue (including stock). */
    async reset() {
      await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
      await Product.insertMany(catalogue);
      razorpay.created.length = 0;
    },
    async stop() {
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}

let userCounter = 0;
/** Signs up a new customer and returns `{ token, user, auth }` where `auth` is the header value. */
async function signUp(harness, overrides = {}) {
  userCounter += 1;
  const body = { name: "Arjun Mehta", email: `customer${userCounter}@example.com`, password: "linen2026", ...overrides };
  const res = await harness.api().post("/api/auth/signup").send(body).expect(201);
  return { ...res.body.data, auth: `Bearer ${res.body.data.token}` };
}

async function signUpAdmin(harness) {
  const session = await signUp(harness);
  await User.updateOne({ email: session.user.email }, { role: "admin" });
  return session;
}

const product = (slug) => Product.findOne({ slug });

function razorpaySignature(orderId, paymentId, secret = env.razorpayKeySecret) {
  return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

module.exports = { env, ADDRESS, startHarness, signUp, signUpAdmin, product, razorpaySignature };
