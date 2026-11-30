/**
 * One order. With ?placed=1 it is the post-payment confirmation;
 * otherwise it is the order detail page inside the account.
 */
import { initLayout } from "../layout.js";
import { api } from "../api.js";
import { requireSignIn, getUser } from "../session.js";
import { $, params } from "../ui.js";
import { esc, money, date, dateTime, addWorkingDays } from "../format.js";
import { stateBlock } from "../components.js";
import { icon } from "../icons.js";

initLayout();

const root = $("[data-order]");
const STEPS = ["Placed", "Paid", "Shipped", "Delivered"];

function estimate(order) {
  const paidAt = order.paidAt || order.createdAt;
  const from = addWorkingDays(paidAt, 3);
  const to = addWorkingDays(paidAt, 5);
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
  return `${fmt.format(from)} – ${fmt.format(to)}`;
}

function addressLines(a) {
  return [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.postalCode}`, a.phone].filter(Boolean).map(esc).join("<br>");
}

function items(order) {
  return order.items.map((i) => `
    <div class="order-item">
      <img src="${esc(i.image.replace(/\.webp$/, "-sm.webp"))}" width="64" height="80" alt="">
      <div><p class="body-s">${esc(i.name)}</p><p class="caption muted">${esc(i.colourName)} · ${esc(i.size)} · Qty ${i.qty}</p></div>
      <p class="body-s price">${money(i.lineTotal)}</p>
    </div>`).join("");
}

function totals(order) {
  return `
    <div class="summary__row"><span>Subtotal</span><span>${money(order.subtotal)}</span></div>
    <div class="summary__row"><span>Shipping</span><span>${order.shipping ? money(order.shipping) : "Free"}</span></div>
    <div class="summary__row summary__row--total"><span>Total</span><span class="price">${money(order.total)}</span></div>`;
}

function renderConfirmation(order) {
  const first = (getUser()?.name || order.shippingAddress.name).split(" ")[0];
  document.title = `Order ${order.number} confirmed — NOIRE`;
  root.innerHTML = `
    <div class="confirm narrow">
      <div style="display:grid;gap:var(--space-4)">
        <span class="confirm__check">${icon("check")}</span>
        <h1 class="h1">Thank you, ${esc(first)}.</h1>
        <p class="muted">Your payment was verified and order ${esc(order.number)} is confirmed. You can follow its status from your account at any time.</p>
      </div>
      <div class="facts">
        <div><span class="label muted">Order</span><span class="price">${esc(order.number)}</span></div>
        <div><span class="label muted">Date</span><span class="price">${date(order.createdAt)}</span></div>
        <div><span class="label muted">Payment</span><span class="price">Paid · Razorpay</span></div>
        <div><span class="label muted">Total</span><span class="price">${money(order.total)}</span></div>
      </div>
      <div class="field-row field-row--stack">
        <div><p class="label muted">Delivering to</p><p class="body-s" style="margin-top:var(--space-2)">${addressLines(order.shippingAddress)}</p></div>
        <div><p class="label muted">Delivery</p><p class="body-s" style="margin-top:var(--space-2)">Standard, 3–5 working days.<br>Estimated ${estimate(order)}.</p></div>
      </div>
      <div style="display:grid;gap:var(--space-4);padding-top:var(--space-5);border-top:1px solid var(--border-default)">${items(order)}</div>
      ${order.stockShortfall ? `<p class="form-error">${icon("alert")}<span>One item sold out while you were paying. We’ll contact you about a refund for it.</span></p>` : ""}
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-4)">
        <a class="btn btn--primary" href="order.html?id=${order.id}">View order</a>
        <a class="btn btn--secondary" href="shop.html">Continue shopping</a>
      </div>
    </div>`;
}

function renderDetail(order) {
  document.title = `Order ${order.number} — NOIRE`;
  const reached = new Map(order.statusHistory.map((s) => [s.status, s.at]));
  const expected = { Shipped: "Expected within 1–2 working days of payment", Delivered: `Expected ${estimate(order)}` };
  root.innerHTML = `
    <div class="container page-head" style="padding-inline:0">
      <nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="account.html">Account</a></li><li><a href="orders.html">Orders</a></li><li aria-current="page">${esc(order.number)}</li></ol></nav>
      <h1 class="h1">Order ${esc(order.number)}</h1>
      <p class="body-s muted">Placed ${date(order.createdAt)}${order.paid ? " · Paid with Razorpay" : " · Awaiting payment"}</p>
    </div>
    <div style="display:grid;gap:var(--space-6);padding-bottom:var(--space-10)">
      <ol class="timeline" aria-label="Order status">
        ${STEPS.map((s) => `<li class="${reached.has(s) ? "is-done" : ""}" ${s === order.status ? 'aria-current="step"' : ""}><span class="price">${s}</span><span class="caption muted">${reached.has(s) ? dateTime(reached.get(s)) : expected[s] || ""}</span></li>`).join("")}
      </ol>
      <div class="order-detail">
        <div class="order-detail__items">${items(order)}</div>
        <aside class="order-panel order-detail__side" aria-label="Delivery and totals">
          <div><p class="label muted">Delivering to</p><p class="body-s" style="margin-top:var(--space-2)">${addressLines(order.shippingAddress)}</p></div>
          <div style="display:grid;gap:var(--space-3);padding-top:var(--space-4);border-top:1px solid var(--border-default)">${totals(order)}</div>
          <p class="caption muted">Need help with this order? <a href="contact.html?order=${encodeURIComponent(order.number)}" style="text-decoration:underline">Contact us</a> and quote ${esc(order.number)}.</p>
        </aside>
      </div>
    </div>`;
}

async function init() {
  if (!requireSignIn()) return;
  const id = params().get("id");
  if (!id) return location.replace("orders.html");
  const order = await api(`/api/orders/${encodeURIComponent(id)}`);
  if (params().get("placed") === "1" && order.paid) renderConfirmation(order);
  else renderDetail(order);
}

init()
  .catch((err) => {
    root.innerHTML = stateBlock(err.status === 404
      ? { title: "We couldn’t find that order", text: "It may belong to a different account.", action: { label: "Your orders", href: "orders.html" } }
      : { iconName: "alert", title: "We couldn’t load this order", text: err.message, action: { label: "Try again", href: location.href } });
  })
  .finally(() => root.removeAttribute("aria-busy"));
