/**
 * NOIRE admin: fulfilment, catalogue edits and the contact inbox.
 * Access is checked against the server (role comes from the database),
 * so hiding this page is a convenience, not the security boundary.
 */
import { api } from "../js/api.js";
import { getToken, clearSession } from "../js/session.js";
import { esc, money, date } from "../js/format.js";
import { $, $$, toast, setBusy, showFormError, showFieldErrors, clearFieldErrors } from "../js/ui.js";

const NEXT = { Paid: "Shipped", Shipped: "Delivered" };
const CATEGORY_NAMES = { shirts: "Shirts", tailoring: "Tailoring", trousers: "Trousers", "polos-knits": "Polos & Knits (archived)" };
let products = [];

/* ---------- Access ---------- */
async function gate() {
  const gateEl = $("[data-gate]");
  const back = encodeURIComponent("admin/index.html");
  if (!getToken()) {
    gateEl.innerHTML = `<h1 class="h2">Admin sign-in required</h1><p>Sign in with an admin account, then reopen this page.</p><a class="btn btn--primary" href="../signin.html?next=${back}">Sign in</a>`;
    return null;
  }
  try {
    const me = await api("/api/auth/me");
    if (me.role !== "admin") {
      gateEl.innerHTML = `<h1 class="h2">No admin access</h1><p>${esc(me.email)} is a customer account.</p><a class="btn btn--secondary" href="../index.html">Back to the shop</a>`;
      return null;
    }
    return me;
  } catch (err) {
    gateEl.innerHTML = `<h1 class="h2">Couldn’t check access</h1><p>${esc(err.message)}</p><a class="btn btn--primary" href="">Try again</a>`;
    return null;
  }
}

/* ---------- Tabs ---------- */
function setupTabs() {
  const tabs = $$('[role="tab"]');
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        $(`#${t.getAttribute("aria-controls")}`).hidden = !selected;
      }
    });
  }
}

/* ---------- Stats ---------- */
function renderStats(orders) {
  const revenue = orders.reduce((sum, o) => sum + o.total, 0);
  const toShip = orders.filter((o) => o.status === "Paid").length;
  const lowRows = products.filter((p) => p.active).flatMap((p) => p.inventory).filter((r) => r.qty <= 2).length;
  $("[data-stats]").innerHTML = [
    ["Paid orders", orders.length],
    ["To ship", toShip],
    ["Revenue (test mode)", money(revenue)],
    ["Sizes at 2 or fewer", lowRows],
  ].map(([label, value]) => `<div class="stat"><span class="label muted">${label}</span><strong>${value}</strong></div>`).join("");
}

/* ---------- Orders ---------- */
async function loadOrders() {
  const orders = await api("/api/admin/orders");
  renderStats(orders);
  const el = $("[data-orders]");
  if (!orders.length) {
    el.innerHTML = '<p class="muted">No paid orders yet.</p>';
    return;
  }
  el.innerHTML = `
    <div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead>
      <tbody>${orders.map((o) => `
        <tr>
          <td><strong>${esc(o.number)}</strong>${o.stockShortfall ? '<br><span class="flag">Stock shortfall: refund or restock</span>' : ""}</td>
          <td>${date(o.createdAt)}</td>
          <td>${esc(o.shippingAddress.name)}<br><span class="muted">${esc(o.email)}</span></td>
          <td>${o.items.map((i) => `${esc(i.name)} · ${esc(i.colourName)} · ${esc(i.size)} × ${i.qty}`).join("<br>")}</td>
          <td>${money(o.total)}</td>
          <td>${esc(o.status)}</td>
          <td>${NEXT[o.status] ? `<button class="btn btn--secondary" style="min-height:36px;min-width:0;padding:0 var(--space-4)" type="button" data-advance="${o.id}" data-to="${NEXT[o.status]}">Mark ${NEXT[o.status].toLowerCase()}</button>` : ""}</td>
        </tr>`).join("")}
      </tbody></table></div>`;
}

/* ---------- Products ---------- */
function stockGrid(p) {
  return `<div class="stock-grid">
    <span></span>${p.sizes.map((s) => `<span>${esc(s)}</span>`).join("")}
    ${p.colours.map((c) => `<span>${esc(c.name)}</span>${p.sizes.map((s) => {
      const qty = p.inventory.find((r) => r.colour === c.slug && r.size === s)?.qty ?? 0;
      return `<input class="field__input ${qty <= 2 ? "is-low" : ""}" type="number" min="0" step="1" value="${qty}" data-colour="${esc(c.slug)}" data-size="${esc(s)}" aria-label="${esc(p.name)} ${esc(c.name)} ${esc(s)} stock">`;
    }).join("")}`).join("")}
  </div>`;
}

async function loadProducts() {
  products = await api("/api/admin/products");
  $("[data-products]").innerHTML = `
    <div class="admin-table-wrap"><table class="admin-table">
      <thead><tr><th>Product</th><th>Price (₹)</th><th>Stock by colour and size</th><th>Visible</th><th>New</th><th></th></tr></thead>
      <tbody>${products.map((p) => `
        <tr data-product="${p.id}">
          <td><strong>${esc(p.name)}</strong><br><span class="muted">${esc(CATEGORY_NAMES[p.category] || p.category)} · ${esc(p.slug)}</span></td>
          <td><input class="field__input" type="number" min="0" step="1" value="${p.price}" data-price aria-label="${esc(p.name)} price"></td>
          <td>${stockGrid(p)}</td>
          <td><label class="choice"><input type="checkbox" data-active ${p.active ? "checked" : ""}><span class="sr-only">Visible in shop</span></label></td>
          <td><label class="choice"><input type="checkbox" data-new ${p.isNewArrival ? "checked" : ""}><span class="sr-only">New arrival</span></label></td>
          <td><button class="btn btn--primary" style="min-height:36px;min-width:0;padding:0 var(--space-4)" type="button" data-save>Save</button></td>
        </tr>`).join("")}
      </tbody></table></div>`;
}

/** Only what was edited is sent, so saving a price can’t undo a sale made since the page loaded. */
function productChanges(row, product) {
  const body = {};
  const price = Number($("[data-price]", row).value);
  const active = $("[data-active]", row).checked;
  const isNewArrival = $("[data-new]", row).checked;
  if (price !== product.price) body.price = price;
  if (active !== product.active) body.active = active;
  if (isNewArrival !== product.isNewArrival) body.isNewArrival = isNewArrival;

  const stock = $$(".stock-grid input", row)
    .map((i) => ({ colour: i.dataset.colour, size: i.dataset.size, from: Number(i.defaultValue), to: Math.max(0, Math.floor(Number(i.value) || 0)) }))
    .filter((c) => c.from !== c.to);
  if (stock.length) body.stock = stock;
  return body;
}

async function saveProduct(row, button) {
  const id = row.dataset.product;
  const body = productChanges(row, products.find((p) => p.id === id));
  if (!Object.keys(body).length) {
    toast("No changes to save");
    return;
  }
  setBusy(button, true, "Saving…");
  try {
    await api(`/api/admin/products/${id}`, { method: "PATCH", body });
    toast("Product saved");
    await loadProducts();
  } catch (err) {
    toast(err.message, { tone: "error" });
    if (err.status === 409) await loadProducts().catch(() => {});
    setBusy(button, false);
  }
}

async function addProduct(form) {
  clearFieldErrors(form);
  const data = Object.fromEntries(new FormData(form));
  const sizes = data.sizes.split(",").map((s) => s.trim()).filter(Boolean);
  const colour = { name: data.colourName.trim(), slug: data.colourSlug.trim().toLowerCase(), hex: data.hex.trim(), image: data.image.trim() };
  const stock = Math.max(0, Math.floor(Number(data.stock) || 0));
  const body = {
    name: data.name,
    slug: data.slug.trim().toLowerCase(),
    category: data.category,
    price: Number(data.price),
    description: data.description,
    material: data.material,
    care: data.care,
    colours: [colour],
    sizes,
    inventory: sizes.map((size) => ({ colour: colour.slug, size, qty: stock })),
  };
  const button = $("button[type=submit]", form);
  setBusy(button, true, "Adding…");
  try {
    await api("/api/admin/products", { method: "POST", body });
    toast("Product added");
    form.reset();
    await loadProducts();
  } catch (err) {
    if (!showFieldErrors(form, err.errors)) showFormError($("[data-form-error]", form), err.message);
  } finally {
    setBusy(button, false);
  }
}

/* ---------- Messages ---------- */
async function loadMessages() {
  const messages = await api("/api/admin/messages");
  $("[data-messages]").innerHTML = messages.length
    ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Received</th><th>From</th><th>Order</th><th>Message</th></tr></thead>
       <tbody>${messages.map((m) => `<tr><td>${date(m.createdAt)}</td><td>${esc(m.name)}<br><a class="muted" href="mailto:${esc(m.email)}">${esc(m.email)}</a></td><td>${esc(m.orderNumber || "—")}</td><td style="max-width:56ch;white-space:pre-wrap">${esc(m.message)}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="muted">No messages yet.</p>';
}

/* ---------- Init ---------- */
async function init() {
  const me = await gate();
  if (!me) return;
  $("[data-gate]").hidden = true;
  $("[data-app]").hidden = false;
  $("[data-who]").innerHTML = `<span class="muted">${esc(me.email)}</span><button class="link" type="button" data-sign-out>Sign out</button>`;
  $("[data-sign-out]").addEventListener("click", () => {
    clearSession();
    location.href = "../index.html";
  });
  setupTabs();

  document.addEventListener("click", async (event) => {
    const advance = event.target.closest("[data-advance]");
    if (advance) {
      setBusy(advance, true);
      try {
        await api(`/api/admin/orders/${advance.dataset.advance}/status`, { method: "PATCH", body: { status: advance.dataset.to } });
        toast(`Order marked ${advance.dataset.to.toLowerCase()}`);
        await loadOrders();
      } catch (err) {
        toast(err.message, { tone: "error" });
        setBusy(advance, false);
      }
    }
    const save = event.target.closest("[data-save]");
    if (save) saveProduct(save.closest("[data-product]"), save);
  });
  $("[data-new-product]").addEventListener("submit", (event) => {
    event.preventDefault();
    addProduct(event.target);
  });

  await loadProducts();
  await Promise.all([loadOrders(), loadMessages()]);
}

init().catch((err) => toast(err.message, { tone: "error" }));
