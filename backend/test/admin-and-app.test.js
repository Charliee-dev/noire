const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startHarness, signUp, signUpAdmin, product, razorpaySignature, ADDRESS } = require("./helpers");

describe("admin", () => {
  let h, admin, customer;
  before(async () => (h = await startHarness()));
  after(() => h.stop());
  beforeEach(async () => {
    await h.reset();
    admin = await signUpAdmin(h);
    customer = await signUp(h);
  });

  it("is closed to guests and customers", async () => {
    await h.api().get("/api/admin/products").expect(401);
    await h.api().get("/api/admin/products").set("Authorization", customer.auth).expect(403);
    await h.api().get("/api/admin/products").set("Authorization", admin.auth).expect(200);
  });

  it("validates new products and ignores fields it does not own", async () => {
    const bad = await h.api().post("/api/admin/products").set("Authorization", admin.auth)
      .send({ name: "Tee", slug: "Not A Slug", category: "hats", price: "cheap" }).expect(400);
    assert.ok(bad.body.errors.slug && bad.body.errors.category && bad.body.errors.price);

    const res = await h.api().post("/api/admin/products").set("Authorization", admin.auth).send({
      name: "Linen Tee",
      slug: "linen-tee",
      category: "shirts",
      price: 2490,
      colours: [{ name: "Ecru", slug: "ecru", hex: "#EDE6D8", image: "images/products/linen-tee-ecru.webp" }],
      sizes: ["S", "M"],
      inventory: [{ colour: "ecru", size: "M", qty: 5 }],
      _id: "000000000000000000000001",
      createdAt: "2000-01-01",
    }).expect(201);
    assert.notEqual(res.body.data.id, "000000000000000000000001");
    assert.equal(res.body.data.stock, 5);

    await h.api().post("/api/admin/products").set("Authorization", admin.auth)
      .send({ name: "Dup", slug: "linen-tee", category: "shirts", price: 1, colours: res.body.data.colours, sizes: ["M"] }).expect(409);
  });

  const save = (id, body, status = 200) =>
    h.api().patch(`/api/admin/products/${id}`).set("Authorization", admin.auth).send(body).expect(status);

  it("keeps a sale made while the product page was open", async () => {
    const camp = await product("linen-camp-collar-shirt");
    const seen = camp.stockFor("chalk", "M");
    const sell = () => camp.updateOne({ $inc: { "inventory.$[r].qty": -1 } }, { arrayFilters: [{ "r.colour": "chalk", "r.size": "M" }] });
    await sell();

    // Changing only the price leaves stock alone.
    await save(camp.id, { price: 4100 });
    let now = await product("linen-camp-collar-shirt");
    assert.equal(now.price, 4100);
    assert.equal(now.stockFor("chalk", "M"), seen - 1);

    // Editing a number that has since changed saves nothing at all.
    await save(camp.id, { price: 1, stock: [{ colour: "chalk", size: "M", from: seen, to: 50 }] }, 409);
    now = await product("linen-camp-collar-shirt");
    assert.equal(now.price, 4100);
    assert.equal(now.stockFor("chalk", "M"), seen - 1);
  });

  it("saves several stock edits together and leaves other sizes alone", async () => {
    const camp = await product("linen-camp-collar-shirt");
    const [m, l] = [camp.stockFor("chalk", "M"), camp.stockFor("bone", "L")];
    const res = await save(camp.id, { stock: [{ colour: "chalk", size: "M", from: m, to: 9 }, { colour: "bone", size: "L", from: l, to: 0 }] });
    assert.equal(res.body.data.stock, camp.stock - m - l + 9);
    const now = await product("linen-camp-collar-shirt");
    assert.equal(now.stockFor("chalk", "M"), 9);
    assert.equal(now.stockFor("bone", "L"), 0);
    assert.equal(now.stockFor("chalk", "L"), camp.stockFor("chalk", "L"));
  });

  it("rejects invalid stock edits and pages loaded before this rule", async () => {
    const camp = await product("linen-camp-collar-shirt");
    const row = { colour: "chalk", size: "M", from: camp.stockFor("chalk", "M"), to: 5 };
    for (const stock of ["x", [{ ...row, to: -1 }], [{ ...row, colour: "plaid" }], [row, row], [{ ...row, from: { $gte: 0 } }]]) {
      await save(camp.id, { stock }, 400);
    }
    const old = await save(camp.id, { inventory: [] }, 400);
    assert.match(old.body.message, /Reload/);
    assert.equal((await product("linen-camp-collar-shirt")).stock, camp.stock);
  });

  it("archives instead of deleting", async () => {
    const dyed = await product("garment-dyed-linen-shirt");
    await h.api().delete(`/api/admin/products/${dyed.id}`).set("Authorization", admin.auth).expect(200);
    await h.api().get("/api/products/garment-dyed-linen-shirt").expect(404);
    assert.ok(await product("garment-dyed-linen-shirt"));
  });

  it("moves orders forward through fulfilment only", async () => {
    const camp = await product("linen-camp-collar-shirt");
    await h.api().post("/api/cart/items").set("Authorization", customer.auth).send({ productId: camp.id, colour: "chalk", size: "M" }).expect(201);
    const data = (await h.api().post("/api/payment/create-order").set("Authorization", customer.auth).send({ address: ADDRESS }).expect(201)).body.data;
    await h.api().post("/api/payment/verify").set("Authorization", customer.auth).send({
      razorpay_order_id: data.razorpayOrderId,
      razorpay_payment_id: "pay_ADMIN1",
      razorpay_signature: razorpaySignature(data.razorpayOrderId, "pay_ADMIN1"),
    }).expect(200);

    const url = `/api/admin/orders/${data.orderId}/status`;
    await h.api().patch(url).set("Authorization", admin.auth).send({ status: "Delivered" }).expect(400);
    await h.api().patch(url).set("Authorization", admin.auth).send({ status: "Shipped" }).expect(200);
    const done = await h.api().patch(url).set("Authorization", admin.auth).send({ status: "Delivered" }).expect(200);
    assert.deepEqual(done.body.data.statusHistory.map((e) => e.status), ["Placed", "Paid", "Shipped", "Delivered"]);
    await h.api().patch(url).set("Authorization", admin.auth).send({ status: "Shipped" }).expect(400);
  });
});

describe("contact form", () => {
  let h;
  before(async () => {
    h = await startHarness({ rateLimits: { contact: { limit: 2 } } });
    await h.reset();
  });
  after(() => h.stop());

  it("validates, stores and rate-limits messages", async () => {
    const bad = await h.api().post("/api/contact").send({ name: "", email: "x", message: "hi" }).expect(400);
    assert.ok(bad.body.errors.name && bad.body.errors.email && bad.body.errors.message);
    await h.api().post("/api/contact").send({ name: "Arjun", email: "arjun@example.com", message: "How does the overshirt fit?" }).expect(201);
    await h.api().post("/api/contact").send({ name: "Arjun", email: "arjun@example.com", message: "Another question here." }).expect(429);
  });
});

describe("app", () => {
  let h;
  before(async () => (h = await startHarness()));
  after(() => h.stop());

  it("reports health and public config", async () => {
    await h.api().get("/api/health").expect(200);
    const config = (await h.api().get("/api/config").expect(200)).body.data;
    assert.deepEqual([config.freeShippingThreshold, config.shippingFee, config.currency], [5000, 149, "INR"]);
    assert.equal(config.razorpayKeyId, "rzp_test_publickey");
  });

  it("returns JSON errors for unknown routes, bad JSON and blocked origins", async () => {
    assert.equal((await h.api().get("/api/nope").expect(404)).body.success, false);
    await h.api().post("/api/auth/login").set("Content-Type", "application/json").send("{bad json").expect(400);
    await h.api().get("/api/config").set("Origin", "https://evil.example").expect(403);
    const allowed = await h.api().get("/api/config").set("Origin", "http://localhost:5500").expect(200);
    assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:5500");
  });

  it("refuses to start with missing or weak secrets", () => {
    const { loadEnv } = require("../config/env");
    assert.throws(() => loadEnv({}), /Missing required/);
    assert.throws(
      () => loadEnv({ MONGO_URI: "x", JWT_SECRET: "short", RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s" }),
      /at least 32/
    );
  });
});
