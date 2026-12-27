const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startHarness, product } = require("./helpers");
const catalogue = require("../data/catalogue");

describe("catalogue", () => {
  let h;
  before(async () => {
    h = await startHarness();
    await h.reset();
  });
  after(() => h.stop());

  it("lists the 8 products in display order with 12 colourways", async () => {
    const res = await h.api().get("/api/products").expect(200);
    const list = res.body.data;
    assert.equal(list.length, 8);
    assert.equal(list[0].slug, "linen-camp-collar-shirt");
    assert.equal(list.reduce((n, p) => n + p.colours.length, 0), 12);
    assert.ok(list.every((p) => p.image && Number.isInteger(p.price) && p.stock > 0));
  });

  it("gives every colour a family in the shop filter", async () => {
    const source = fs.readFileSync(path.join(__dirname, "../../frontend/js/colour-families.js"), "utf8");
    const { familyOf, inFamily } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    const missing = catalogue.flatMap((p) => p.colours).filter((c) => familyOf(c.slug) === "Other").map((c) => c.slug);
    assert.deepEqual(missing, []);
    const count = (family) => catalogue.filter((p) => inFamily(p, family)).length;
    assert.deepEqual([count("Neutrals"), count("Greens"), count("Browns")], [5, 2, 2]);
    assert.equal(familyOf("a-new-colour"), "Other");
  });

  it("filters by category", async () => {
    const counts = {};
    for (const category of ["shirts", "tailoring", "trousers"]) {
      counts[category] = (await h.api().get(`/api/products?category=${category}`).expect(200)).body.data.length;
    }
    assert.deepEqual(counts, { shirts: 5, tailoring: 2, trousers: 1 });
    await h.api().get("/api/products?category=hats").expect(400);
  });

  it("searches names, materials and colours, and treats input as text", async () => {
    const wool = (await h.api().get("/api/products?q=wool").expect(200)).body.data.map((p) => p.slug).sort();
    assert.deepEqual(wool, ["pleated-wide-trousers", "unstructured-wool-blazer"]);
    const regex = (await h.api().get("/api/products?q=.*").expect(200)).body.data;
    assert.equal(regex.length, 0);
  });

  it("finds a product by slug or id, and 404s otherwise", async () => {
    const bySlug = (await h.api().get("/api/products/band-collar-linen-shirt").expect(200)).body.data;
    const byId = (await h.api().get(`/api/products/${bySlug.id}`).expect(200)).body.data;
    assert.equal(byId.slug, "band-collar-linen-shirt");
    await h.api().get("/api/products/does-not-exist").expect(404);
    await h.api().get("/api/products/000000000000000000000000").expect(404);
  });

  it("hides archived products", async () => {
    await (await product("garment-dyed-linen-shirt")).updateOne({ active: false });
    await h.api().get("/api/products/garment-dyed-linen-shirt").expect(404);
    assert.equal((await h.api().get("/api/products").expect(200)).body.data.length, 7);
  });
});
