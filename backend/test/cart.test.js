const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startHarness, signUp, product } = require("./helpers");
const { shippingFor } = require("../services/pricing");

describe("shipping rule", () => {
  it("is free from ₹5,000 and ₹149 below it", () => {
    assert.equal(shippingFor(0), 0);
    assert.equal(shippingFor(4999), 149);
    assert.equal(shippingFor(5000), 0);
    assert.equal(shippingFor(8480), 0);
  });
});

describe("cart", () => {
  let h, s, camp, band, trousers;
  before(async () => (h = await startHarness()));
  after(() => h.stop());
  beforeEach(async () => {
    await h.reset();
    s = await signUp(h);
    camp = await product("linen-camp-collar-shirt");
    band = await product("band-collar-linen-shirt");
    trousers = await product("pleated-wide-trousers");
  });

  const add = (body, status) => h.api().post("/api/cart/items").set("Authorization", s.auth).send(body).expect(status);

  it("requires sign-in", async () => {
    await h.api().get("/api/cart").expect(401);
  });

  it("ignores any price sent by the browser", async () => {
    const res = await add({ productId: camp.id, colour: "chalk", size: "M", qty: 1, price: 1, name: "Free shirt" }, 201);
    const [line] = res.body.data.lines;
    assert.equal(line.unitPrice, 3990);
    assert.equal(line.name, "Linen Camp-Collar Shirt");
    assert.equal(res.body.data.total, 3990 + 149);
  });

  it("charges shipping below ₹5,000 and drops it at the threshold", async () => {
    let res = await add({ productId: band.id, colour: "ivory", size: "M" }, 201);
    assert.deepEqual([res.body.data.subtotal, res.body.data.shipping, res.body.data.total], [3290, 149, 3439]);
    res = await add({ productId: trousers.id, colour: "stone", size: "32" }, 201);
    assert.deepEqual([res.body.data.subtotal, res.body.data.shipping, res.body.data.total], [7780, 0, 7780]);
  });

  it("merges identical selections into one line", async () => {
    await add({ productId: camp.id, colour: "chalk", size: "M", qty: 1 }, 201);
    const res = await add({ productId: camp.id, colour: "chalk", size: "M", qty: 2 }, 200);
    assert.equal(res.body.data.lines.length, 1);
    assert.equal(res.body.data.lines[0].qty, 3);
  });

  it("refuses sold-out sizes, unknown colours and too many items", async () => {
    const soldOut = await add({ productId: camp.id, colour: "chalk", size: "XXL" }, 409);
    assert.match(soldOut.body.message, /sold out/);
    await add({ productId: camp.id, colour: "purple", size: "M" }, 404);
    await add({ productId: camp.id, colour: "chalk", size: "M", qty: 11 }, 400);
    const tooMany = await add({ productId: camp.id, colour: "bone", size: "XXL", qty: 3 }, 409);
    assert.equal(tooMany.body.errors.available, 2);
  });

  it("updates and removes lines, enforcing stock", async () => {
    const created = await add({ productId: camp.id, colour: "chalk", size: "XS" }, 201);
    const id = created.body.data.lines[0].id;
    await h.api().patch(`/api/cart/items/${id}`).set("Authorization", s.auth).send({ qty: 5 }).expect(409); // only 4 left
    const updated = await h.api().patch(`/api/cart/items/${id}`).set("Authorization", s.auth).send({ qty: 4 }).expect(200);
    assert.equal(updated.body.data.subtotal, 4 * 3990);
    const removed = await h.api().delete(`/api/cart/items/${id}`).set("Authorization", s.auth).expect(200);
    assert.equal(removed.body.data.lines.length, 0);
    assert.equal(removed.body.data.total, 0);
  });

  it("flags lines whose stock changed after they were added", async () => {
    await add({ productId: band.id, colour: "ivory", size: "M", qty: 3 }, 201);
    await band.updateOne({ $set: { "inventory.$[r].qty": 1 } }, { arrayFilters: [{ "r.colour": "ivory", "r.size": "M" }] });
    const res = await h.api().get("/api/cart").set("Authorization", s.auth).expect(200);
    assert.equal(res.body.data.lines[0].issue, "insufficient_stock");
    assert.equal(res.body.data.hasIssues, true);
    assert.equal(res.body.data.subtotal, 0);
  });

  it("merges a guest bag, capping to stock and skipping invalid lines", async () => {
    const res = await h.api().post("/api/cart/merge").set("Authorization", s.auth).send({
      items: [
        { productId: camp.id, colour: "chalk", size: "XS", qty: 9 }, // only 4 in stock
        { productId: camp.id, colour: "chalk", size: "XXL", qty: 1 }, // sold out
        { productId: "not-an-id", colour: "chalk", size: "M", qty: 1 },
        { productId: trousers.id, colour: "stone", size: "32", qty: 1 },
      ],
    }).expect(200);
    const qtys = res.body.data.lines.map((l) => [l.slug, l.size, l.qty]);
    assert.deepEqual(qtys, [["linen-camp-collar-shirt", "XS", 4], ["pleated-wide-trousers", "32", 1]]);
  });

  it("keeps every item when a new bag is filled from several places at once", async () => {
    await Promise.all([
      add({ productId: camp.id, colour: "chalk", size: "M", qty: 1 }, 201),
      add({ productId: camp.id, colour: "bone", size: "M", qty: 1 }, 201),
      add({ productId: camp.id, colour: "chalk", size: "L", qty: 1 }, 201),
    ]);
    const res = await h.api().get("/api/cart").set("Authorization", s.auth).expect(200);
    assert.equal(res.body.data.lines.length, 3);
  });

  it("counts every add when the same item is added at the same moment", async () => {
    const body = { productId: camp.id, colour: "chalk", size: "M", qty: 1 };
    await add(body, 201);
    await Promise.all([add(body, 200), add(body, 200)]);
    const res = await h.api().get("/api/cart").set("Authorization", s.auth).expect(200);
    assert.equal(res.body.data.lines[0].qty, 3);
  });
});
