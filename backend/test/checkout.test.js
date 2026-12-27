const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startHarness, signUp, product, razorpaySignature, ADDRESS } = require("./helpers");
const Order = require("../models/Order");

describe("checkout", () => {
  let h, s, camp, trousers;
  before(async () => (h = await startHarness()));
  after(() => h.stop());
  beforeEach(async () => {
    await h.reset();
    s = await signUp(h);
    camp = await product("linen-camp-collar-shirt");
    trousers = await product("pleated-wide-trousers");
  });

  const fillBag = async () => {
    for (const body of [{ productId: camp.id, colour: "chalk", size: "M" }, { productId: trousers.id, colour: "stone", size: "32" }]) {
      await h.api().post("/api/cart/items").set("Authorization", s.auth).send(body).expect(201);
    }
  };
  const createOrder = (status = 201, body = { address: ADDRESS }) =>
    h.api().post("/api/payment/create-order").set("Authorization", s.auth).send(body).expect(status);
  const verify = (data, overrides = {}, status = 200) => {
    const paymentId = overrides.paymentId || "pay_TEST123";
    return h.api().post("/api/payment/verify").set("Authorization", overrides.auth || s.auth).send({
      razorpay_order_id: data.razorpayOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: overrides.signature || razorpaySignature(data.razorpayOrderId, paymentId),
    }).expect(status);
  };
  const stockOf = async (slug, colour, size) => (await product(slug)).stockFor(colour, size);

  it("refuses an empty bag and an invalid address", async () => {
    await createOrder(400);
    await fillBag();
    const res = await createOrder(400, { address: { ...ADDRESS, postalCode: "abc", city: "" } });
    assert.ok(res.body.errors["address.postalCode"]);
    assert.ok(res.body.errors["address.city"]);
  });

  it("asks Razorpay for exactly the server-priced total", async () => {
    await fillBag();
    const res = await createOrder();
    const data = res.body.data;
    assert.equal(data.amount, 8480 * 100);
    assert.equal(h.razorpay.created[0].amount, 8480 * 100);
    assert.equal(data.keyId, "rzp_test_publickey");
    assert.equal(data.prefill.contact, "+91 98765 43210");
    assert.match(data.number, /^#[0-9A-F]{6}$/);

    const pending = await Order.findById(data.orderId);
    assert.equal(pending.paid, false);
    assert.equal(pending.shipping, 0);
    // Unpaid attempts are not shown as orders.
    assert.equal((await h.api().get("/api/orders").set("Authorization", s.auth).expect(200)).body.data.length, 0);
  });

  it("uses the price in the database even if it changed after adding to the bag", async () => {
    await fillBag();
    await camp.updateOne({ price: 4200 });
    const res = await createOrder();
    assert.equal(res.body.data.amount, (4200 + 4490) * 100);
  });

  it("stops checkout when an item sold out in the meantime", async () => {
    await fillBag();
    await trousers.updateOne({ $set: { "inventory.$[r].qty": 0 } }, { arrayFilters: [{ "r.colour": "stone", "r.size": "32" }] });
    const res = await createOrder(409);
    assert.equal(res.body.errors.lines[0].issue, "sold_out");
    assert.equal(h.razorpay.created.length, 0);
  });

  it("leaves no pending order behind when Razorpay is down", async () => {
    await fillBag();
    h.razorpay.failNextCall();
    await createOrder(502);
    assert.equal(await Order.countDocuments(), 0);
  });

  it("gives two tabs with the same bag one order to pay", async () => {
    await fillBag();
    const first = (await createOrder()).body.data;
    const second = (await createOrder(201, { address: { ...ADDRESS, city: "Pune" } })).body.data;
    assert.equal(second.razorpayOrderId, first.razorpayOrderId);
    assert.equal(second.amount, first.amount);
    assert.equal(h.razorpay.created.length, 1);
    assert.equal((await Order.findById(first.orderId)).shippingAddress.city, "Pune");
  });

  it("gives simultaneous checkouts of the same bag one order to pay", async () => {
    await fillBag();
    const all = await Promise.all([createOrder(), createOrder(), createOrder()]);
    assert.equal(new Set(all.map((r) => r.body.data.razorpayOrderId)).size, 1);
    assert.equal(await Order.countDocuments(), 1);
  });

  it("starts a new order when the bag changed, or was already bought once", async () => {
    await fillBag();
    const first = (await createOrder()).body.data;
    await h.api().post("/api/cart/items").set("Authorization", s.auth).send({ productId: camp.id, colour: "bone", size: "M" }).expect(201);
    const bigger = (await createOrder()).body.data;
    assert.notEqual(bigger.razorpayOrderId, first.razorpayOrderId);
    await verify(bigger);

    await fillBag();
    await verify((await createOrder()).body.data);
    await fillBag();
    const again = (await createOrder()).body.data;
    assert.notEqual(again.razorpayOrderId, first.razorpayOrderId);
    await verify(again, { paymentId: "pay_TEST456" });
    assert.equal(await Order.countDocuments({ paid: true }), 3);
  });

  it("doesn’t reuse an order that is close to being cleaned up", async () => {
    await fillBag();
    const first = (await createOrder()).body.data;
    await Order.collection.updateOne({ "payment.orderId": first.razorpayOrderId }, { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } });
    const second = (await createOrder()).body.data;
    assert.notEqual(second.razorpayOrderId, first.razorpayOrderId);
  });

  it("rejects a forged signature", async () => {
    await fillBag();
    const data = (await createOrder()).body.data;
    await verify(data, { signature: "0".repeat(64) }, 400);
    await verify(data, { signature: razorpaySignature(data.razorpayOrderId, "pay_TEST123", "wrong-secret") }, 400);
    assert.equal((await Order.findById(data.orderId)).paid, false);
  });

  it("won't let one customer confirm another customer's order", async () => {
    await fillBag();
    const data = (await createOrder()).body.data;
    const other = await signUp(h);
    await verify(data, { auth: other.auth }, 404);
  });

  it("confirms payment, takes stock once and empties the bag", async () => {
    await fillBag();
    const before = await stockOf("linen-camp-collar-shirt", "chalk", "M");
    const data = (await createOrder()).body.data;

    const order = (await verify(data)).body.data;
    assert.equal(order.paid, true);
    assert.equal(order.status, "Paid");
    assert.deepEqual(order.statusHistory.map((e) => e.status), ["Placed", "Paid"]);
    assert.equal(order.total, 8480);
    assert.equal(await stockOf("linen-camp-collar-shirt", "chalk", "M"), before - 1);

    const bag = (await h.api().get("/api/cart").set("Authorization", s.auth).expect(200)).body.data;
    assert.equal(bag.lines.length, 0);

    const orders = (await h.api().get("/api/orders").set("Authorization", s.auth).expect(200)).body.data;
    assert.equal(orders.length, 1);
    assert.equal(orders[0].shippingAddress.city, "Mumbai");

    // Replaying the same successful callback must not create a second order or take stock again.
    const again = (await verify(data)).body.data;
    assert.equal(again.id, order.id);
    assert.equal(await stockOf("linen-camp-collar-shirt", "chalk", "M"), before - 1);
    assert.equal(await Order.countDocuments({ paid: true }), 1);
  });

  it("handles two simultaneous confirmations as one", async () => {
    await fillBag();
    const before = await stockOf("pleated-wide-trousers", "stone", "32");
    const data = (await createOrder()).body.data;
    await Promise.all([verify(data), verify(data)]);
    assert.equal(await stockOf("pleated-wide-trousers", "stone", "32"), before - 1);
  });

  it("records a stock shortfall instead of going below zero", async () => {
    await fillBag();
    const data = (await createOrder()).body.data;
    // Someone else bought the last pair between checkout and payment.
    await trousers.updateOne({ $set: { "inventory.$[r].qty": 0 } }, { arrayFilters: [{ "r.colour": "stone", "r.size": "32" }] });
    const campBefore = await stockOf("linen-camp-collar-shirt", "chalk", "M");

    const order = (await verify(data)).body.data;
    assert.equal(order.paid, true);
    assert.equal(order.stockShortfall, true);
    assert.equal(await stockOf("pleated-wide-trousers", "stone", "32"), 0);
    // The shirt decrement was rolled back, so stock is consistent.
    assert.equal(await stockOf("linen-camp-collar-shirt", "chalk", "M"), campBefore);
  });

  it("can save the address to the account during checkout", async () => {
    await fillBag();
    await createOrder(201, { address: ADDRESS, saveAddress: true });
    const me = (await h.api().get("/api/auth/me").set("Authorization", s.auth).expect(200)).body.data;
    assert.equal(me.address.postalCode, "400050");
  });
});

describe("payment limit", () => {
  let h;
  before(async () => {
    h = await startHarness({ rateLimits: { auth: { limit: 10_000 }, payment: { limit: 2 } } });
    await h.reset();
  });
  after(() => h.stop());

  it("limits how often one customer can start a payment, without blocking others", async () => {
    const [a, b] = [await signUp(h), await signUp(h)];
    const start = (who, status) => h.api().post("/api/payment/create-order").set("Authorization", who.auth).send({ address: ADDRESS }).expect(status);
    await start(a, 400); // empty bag
    await start(a, 400);
    const blocked = await start(a, 429);
    assert.match(blocked.body.message, /Too many payment attempts/);
    await start(b, 400);
  });
});

describe("unpaid order cleanup", () => {
  let h;
  before(async () => (h = await startHarness()));
  after(() => h.stop());

  it("expires unpaid checkout attempts after 7 days and never touches paid orders", async () => {
    await Order.syncIndexes();
    const ttl = (await Order.collection.indexes()).find((i) => i.name === "unpaid_order_ttl");
    assert.ok(ttl, "TTL index exists");
    assert.deepEqual(ttl.key, { createdAt: 1 });
    assert.equal(ttl.expireAfterSeconds, 7 * 24 * 60 * 60);
    assert.deepEqual(ttl.partialFilterExpression, { paid: false });
  });
});
