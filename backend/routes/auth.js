const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { createValidator } = require("../lib/validate");
const { conflict, unauthorized, badRequest } = require("../lib/httpError");
const { signToken } = require("../middleware/auth");

module.exports = function authRoutes({ env, requireAuth, limiters }) {
  const authLimiter = limiters.auth;
  const router = express.Router();

  // Compared against when the email is unknown, so both failures take as long as a real check.
  const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

  const session = (user) => ({ token: signToken(user, env), user: user.toJSON() });

  router.post("/signup", authLimiter, async (req, res) => {
    const v = createValidator();
    const name = v.string(req.body?.name, "name", { max: 80, label: "Full name" });
    const email = v.email(req.body?.email);
    const password = v.password(req.body?.password);
    v.collect();

    if (await User.exists({ email })) {
      throw conflict("An account with this email already exists. Try signing in instead.");
    }

    const user = new User({ name, email });
    await user.setPassword(password);
    try {
      await user.save();
    } catch (err) {
      if (err?.code === 11000) throw conflict("An account with this email already exists. Try signing in instead.");
      throw err;
    }

    res.status(201).json({ success: true, data: session(user) });
  });

  router.post("/login", authLimiter, async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      throw badRequest("Enter your email and password.");
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    // Same message whether the email or the password is wrong, so accounts can’t be enumerated.
    const matches = user ? await user.checkPassword(password) : (await bcrypt.compare(password, DUMMY_HASH), false);
    if (!matches) {
      throw unauthorized("That email and password don’t match. Check both and try again.");
    }

    res.json({ success: true, data: session(user) });
  });

  router.get("/me", requireAuth, (req, res) => {
    res.json({ success: true, data: req.user.toJSON() });
  });

  router.put("/me", requireAuth, async (req, res) => {
    const v = createValidator();
    const name = v.string(req.body?.name, "name", { max: 80, label: "Full name" });
    v.collect();

    req.user.name = name;
    await req.user.save();
    res.json({ success: true, data: req.user.toJSON() });
  });

  router.put("/me/address", requireAuth, async (req, res) => {
    const v = createValidator();
    const address = v.address(req.body?.address);
    v.collect();

    req.user.address = address;
    await req.user.save();
    res.json({ success: true, data: req.user.toJSON() });
  });

  router.put("/me/password", requireAuth, authLimiter, async (req, res) => {
    const v = createValidator();
    const current = v.string(req.body?.currentPassword, "currentPassword", { max: 128, label: "Current password" });
    const next = v.password(req.body?.newPassword, "newPassword");
    v.collect();

    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.checkPassword(current))) {
      throw badRequest("Please check the highlighted fields.", { currentPassword: "Current password is incorrect." });
    }
    await user.setPassword(next);
    await user.save();
    // Older tokens stop working, so hand back a fresh session for this device.
    res.json({ success: true, message: "Password updated.", data: session(user) });
  });

  return router;
};
