const { rateLimit } = require("express-rate-limit");

const DEFAULTS = Object.freeze({
  // Sign-in and sign-up: slows password guessing without getting in a real customer's way.
  auth: { windowMs: 15 * 60 * 1000, limit: 20, text: "Too many attempts. Please wait a few minutes and try again." },
  // Contact form: stops the inbox from being flooded.
  contact: { windowMs: 60 * 60 * 1000, limit: 5, text: "You’ve sent several messages already. Please try again later." },
  // Starting a payment creates an order here and at Razorpay. Counted per customer, not per network.
  payment: {
    windowMs: 15 * 60 * 1000,
    limit: 20,
    text: "Too many payment attempts. Please wait a few minutes and try again.",
    keyGenerator: (req) => req.user.id,
  },
});

/** Creates fresh limiters for one app instance; `overrides` lets tests change the limits. */
function createLimiters(overrides = {}) {
  const build = (name) => {
    const { windowMs, limit, text, keyGenerator } = { ...DEFAULTS[name], ...overrides[name] };
    return rateLimit({
      windowMs,
      limit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { success: false, message: text },
      ...(keyGenerator && { keyGenerator }),
    });
  };
  return { auth: build("auth"), contact: build("contact"), payment: build("payment") };
}

module.exports = { createLimiters };
