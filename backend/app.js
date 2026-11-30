/**
 * Builds the Express app without starting a server or connecting to the
 * database, so tests can run it in-process with an in-memory MongoDB and
 * a stubbed Razorpay client.
 */
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const mongoose = require("mongoose");

const commerce = require("./config/commerce");
const { requireAuth, requireAdmin } = require("./middleware/auth");
const { notFoundHandler, errorHandler } = require("./middleware/errors");
const { createLimiters } = require("./middleware/rateLimits");

function createApp({ env, razorpay, rateLimits }) {
  const app = express();
  const deps = { env, razorpay, requireAuth: requireAuth(env), requireAdmin, limiters: createLimiters(rateLimits) };

  app.set("trust proxy", 1); // Render terminates TLS in front of the app
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, health checks, same-origin) are allowed.
        if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
        const err = new Error(`Origin ${origin} not allowed`);
        err.code = "CORS_REJECTED";
        return callback(err);
      },
    })
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    const db = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
    res.status(db === "connected" ? 200 : 503).json({ success: db === "connected", data: { db } });
  });

  /** Public storefront settings, so the UI never hard-codes business rules. */
  app.get("/api/config", (req, res) => {
    res.json({
      success: true,
      data: {
        currency: commerce.currency,
        freeShippingThreshold: commerce.freeShippingThreshold,
        shippingFee: commerce.shippingFee,
        maxQuantityPerLine: commerce.maxQuantityPerLine,
        razorpayKeyId: env.razorpayKeyId,
      },
    });
  });

  app.use("/api/auth", require("./routes/auth")(deps));
  app.use("/api/products", require("./routes/products")(deps));
  app.use("/api/cart", require("./routes/cart")(deps));
  app.use("/api/wishlist", require("./routes/wishlist")(deps));
  app.use("/api/orders", require("./routes/orders")(deps));
  app.use("/api/payment", require("./routes/payments")(deps));
  app.use("/api/contact", require("./routes/contact")(deps));
  app.use("/api/admin", require("./routes/admin")(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
