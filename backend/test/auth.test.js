const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { startHarness, signUp, ADDRESS } = require("./helpers");

describe("auth", () => {
  let h;
  before(async () => (h = await startHarness()));
  after(() => h.stop());
  beforeEach(() => h.reset());

  it("rejects sign-up with field-level errors", async () => {
    const res = await h.api().post("/api/auth/signup").send({ email: "not-an-email", password: "short" }).expect(400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.name);
    assert.ok(res.body.errors.email);
    assert.ok(res.body.errors.password);
  });

  it("requires a letter and a number in the password", async () => {
    const res = await h.api().post("/api/auth/signup").send({ name: "A", email: "a@example.com", password: "onlyletters" }).expect(400);
    assert.match(res.body.errors.password, /letter and a number/);
  });

  it("creates an account, returns a token and never exposes the password", async () => {
    const res = await h.api().post("/api/auth/signup").send({ name: " Arjun Mehta ", email: "Arjun@Example.com", password: "linen2026" }).expect(201);
    const { token, user } = res.body.data;
    assert.ok(token);
    assert.equal(user.name, "Arjun Mehta");
    assert.equal(user.email, "arjun@example.com");
    assert.equal(user.role, "user");
    assert.equal(user.password, undefined);
  });

  it("refuses a duplicate email with 409", async () => {
    await signUp(h, { email: "dup@example.com" });
    const res = await h.api().post("/api/auth/signup").send({ name: "B", email: "DUP@example.com", password: "linen2026" }).expect(409);
    assert.match(res.body.message, /already exists/);
  });

  it("uses one message for a wrong password and an unknown email", async () => {
    await signUp(h, { email: "known@example.com" });
    const wrong = await h.api().post("/api/auth/login").send({ email: "known@example.com", password: "nope12345" }).expect(401);
    const unknown = await h.api().post("/api/auth/login").send({ email: "ghost@example.com", password: "nope12345" }).expect(401);
    assert.equal(wrong.body.message, unknown.body.message);
  });

  it("signs in with the right password", async () => {
    await signUp(h, { email: "login@example.com" });
    const res = await h.api().post("/api/auth/login").send({ email: " LOGIN@example.com ", password: "linen2026" }).expect(200);
    assert.ok(res.body.data.token);
  });

  it("protects /me and rejects tampered tokens", async () => {
    await h.api().get("/api/auth/me").expect(401);
    await h.api().get("/api/auth/me").set("Authorization", "Bearer not.a.token").expect(401);
    const s = await signUp(h);
    const res = await h.api().get("/api/auth/me").set("Authorization", s.auth).expect(200);
    assert.equal(res.body.data.email, s.user.email);
  });

  it("updates the name and saves a validated address", async () => {
    const s = await signUp(h);
    await h.api().put("/api/auth/me").set("Authorization", s.auth).send({ name: "Arjun M." }).expect(200);

    const bad = await h.api().put("/api/auth/me/address").set("Authorization", s.auth).send({ address: { ...ADDRESS, postalCode: "012345", phone: "12345" } }).expect(400);
    assert.ok(bad.body.errors["address.postalCode"]);
    assert.ok(bad.body.errors["address.phone"]);

    const ok = await h.api().put("/api/auth/me/address").set("Authorization", s.auth).send({ address: ADDRESS }).expect(200);
    assert.equal(ok.body.data.name, "Arjun M.");
    assert.equal(ok.body.data.address.phone, "+91 98765 43210");
  });

  it("changes the password only with the current one", async () => {
    const s = await signUp(h, { email: "pw@example.com" });
    await h.api().put("/api/auth/me/password").set("Authorization", s.auth).send({ currentPassword: "wrong123", newPassword: "cotton2027" }).expect(400);
    await h.api().put("/api/auth/me/password").set("Authorization", s.auth).send({ currentPassword: "linen2026", newPassword: "cotton2027" }).expect(200);
    await h.api().post("/api/auth/login").send({ email: "pw@example.com", password: "cotton2027" }).expect(200);
  });

  it("signs out older sessions after a password change and returns a fresh one", async () => {
    const s = await signUp(h, { email: "revoke@example.com" });
    const other = await h.api().post("/api/auth/login").send({ email: "revoke@example.com", password: "linen2026" }).expect(200);
    // JWT iat has one-second resolution, so let the existing tokens age past the change.
    await new Promise((r) => setTimeout(r, 1100));

    const changed = await h.api().put("/api/auth/me/password").set("Authorization", s.auth).send({ currentPassword: "linen2026", newPassword: "cotton2027" }).expect(200);
    assert.ok(changed.body.data.token);
    assert.equal(changed.body.data.user.passwordChangedAt, undefined);

    await h.api().get("/api/auth/me").set("Authorization", s.auth).expect(401);
    await h.api().get("/api/auth/me").set("Authorization", `Bearer ${other.body.data.token}`).expect(401);
    await h.api().get("/api/auth/me").set("Authorization", `Bearer ${changed.body.data.token}`).expect(200);
  });

  it("checks a password even for an unknown email, so timing doesn’t reveal accounts", async () => {
    await signUp(h, { email: "known@example.com" });
    const time = async (email) => {
      const start = process.hrtime.bigint();
      await h.api().post("/api/auth/login").send({ email, password: "wrong12345" }).expect(401);
      return Number(process.hrtime.bigint() - start) / 1e6;
    };
    const known = await time("known@example.com");
    const unknown = await time("nobody@example.com");
    // Both run one bcrypt comparison at cost 12; without the dummy check the unknown email returns in a few ms.
    assert.ok(unknown > known * 0.5, `unknown ${unknown.toFixed(0)}ms vs known ${known.toFixed(0)}ms`);
  });
});

describe("auth rate limit", () => {
  let h;
  before(async () => (h = await startHarness({ rateLimits: { auth: { limit: 3 } } })));
  after(() => h.stop());

  it("returns 429 after too many attempts", async () => {
    await h.reset();
    for (let i = 0; i < 3; i++) {
      await h.api().post("/api/auth/login").send({ email: "x@example.com", password: "nope12345" }).expect(401);
    }
    const res = await h.api().post("/api/auth/login").send({ email: "x@example.com", password: "nope12345" }).expect(429);
    assert.match(res.body.message, /Too many attempts/);
  });
});
