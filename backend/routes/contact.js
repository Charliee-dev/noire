const express = require("express");
const ContactMessage = require("../models/ContactMessage");
const { createValidator } = require("../lib/validate");

module.exports = function contactRoutes({ limiters }) {
  const router = express.Router();

  /** Body: { name, email, orderNumber?, message } */
  router.post("/", limiters.contact, async (req, res) => {
    const v = createValidator();
    const name = v.string(req.body?.name, "name", { max: 80, label: "Name" });
    const email = v.email(req.body?.email);
    const orderNumber = v.string(req.body?.orderNumber, "orderNumber", { max: 12, optional: true, label: "Order number" });
    const message = v.string(req.body?.message, "message", { min: 10, max: 2000, label: "Message" });
    v.collect();

    await ContactMessage.create({ name, email, orderNumber, message });
    res.status(201).json({ success: true, message: "Thanks. We'll reply within two working days." });
  });

  return router;
};
