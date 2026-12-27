const express = require("express");
const { createValidator } = require("../lib/validate");
const { createPendingOrder, confirmPayment } = require("../services/checkout");

module.exports = function paymentRoutes({ env, requireAuth, razorpay, limiters }) {
  const router = express.Router();
  router.use(requireAuth);

  /**
   * Body: { address, saveAddress? }
   * Returns everything the browser needs to open Razorpay Checkout.
   */
  router.post("/create-order", limiters.payment, async (req, res) => {
    const v = createValidator();
    const address = v.address(req.body?.address);
    v.collect();

    if (req.body?.saveAddress === true) {
      req.user.address = address;
      await req.user.save();
    }

    const { order, razorpayOrder } = await createPendingOrder({ user: req.user, address, razorpay });

    res.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        number: order.number,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: env.razorpayKeyId,
        prefill: { name: address.name, email: req.user.email, contact: address.phone },
      },
    });
  });

  /** Body: the three fields Razorpay Checkout returns on success. */
  router.post("/verify", async (req, res) => {
    const v = createValidator();
    const orderId = v.string(req.body?.razorpay_order_id, "razorpay_order_id", { max: 64 });
    const paymentId = v.string(req.body?.razorpay_payment_id, "razorpay_payment_id", { max: 64 });
    const signature = v.string(req.body?.razorpay_signature, "razorpay_signature", { max: 128 });
    v.collect();

    const order = await confirmPayment({
      user: req.user,
      orderId,
      paymentId,
      signature,
      secret: env.razorpayKeySecret,
    });

    res.json({ success: true, data: order });
  });

  return router;
};
