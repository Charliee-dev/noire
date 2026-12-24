/**
 * Checkout: (1) contact and delivery details, (2) review and pay.
 * Totals shown here come from the server bag; the amount charged comes
 * from the order the server creates, never from this page.
 */
import { api, ApiError } from "../api.js";
import { getBag } from "../bag.js";
import { requireSignIn, updateUser } from "../session.js";
import { RAZORPAY_SCRIPT } from "../config.js";
import { $, setBusy, showFieldErrors, clearFieldErrors, showFormError, toast } from "../ui.js";
import { INDIAN_STATES } from "../india.js";
import { esc, money, plural } from "../format.js";
import { stateBlock } from "../components.js";
import { icon } from "../icons.js";


const main = $("[data-main]");
const side = $("[data-side]");
const root = $("[data-checkout]");
let bag;
let user;
let details; // { address, saveAddress } after step 1

function orderPanel() {
  return `
    <div class="order-panel">
      <h2 class="h3">Your order</h2>
      ${bag.lines.map((l) => `
        <div class="order-item">
          <img src="${esc(l.image.replace(/\.webp$/, "-sm.webp"))}" width="64" height="80" alt="">
          <div><p class="body-s">${esc(l.name)}</p><p class="caption muted">${esc(l.colourName)} · ${esc(l.size)} · Qty ${l.qty}</p></div>
          <p class="body-s price">${money(l.lineTotal)}</p>
        </div>`).join("")}
      <div class="summary__row" style="padding-top:var(--space-4);border-top:1px solid var(--border-default)"><span>Subtotal</span><span>${money(bag.subtotal)}</span></div>
      <div class="summary__row"><span>Shipping</span><span>${bag.shipping ? money(bag.shipping) : "Free"}</span></div>
      <div class="summary__row summary__row--total"><span>Total</span><span class="price">${money(bag.total)}</span></div>
      <p class="caption muted">Prices include GST.</p>
    </div>`;
}

function renderSummary() {
  side.innerHTML = orderPanel();
  const toggle = $("[data-mobile-summary]");
  toggle.hidden = false;
  $("[data-mobile-panel]").innerHTML = orderPanel();
  $("[data-toggle-total]").textContent = money(bag.total);
  toggle.addEventListener("toggle", () => {
    $("[data-toggle-label]").textContent = toggle.open ? "Hide order summary" : `Show order summary · ${plural(bag.itemCount, "item")}`;
  });
  $("[data-toggle-label]").textContent = `Show order summary · ${plural(bag.itemCount, "item")}`;
}

function setStep(step) {
  const detailsStep = $("[data-step-details]");
  const paymentStep = $("[data-step-payment]");
  detailsStep.classList.toggle("is-done", step === "payment");
  detailsStep.toggleAttribute("aria-current", step === "details");
  paymentStep.toggleAttribute("aria-current", step === "payment");
  (step === "details" ? detailsStep : paymentStep).setAttribute("aria-current", "step");

  const back = $("[data-back]");
  $("[data-back-label]").textContent = step === "payment" ? "Back to details" : "Back to bag";
  back.setAttribute("href", step === "payment" ? "#details" : "bag.html");
  $("[data-step-compact]").textContent = step === "payment" ? "Step 3 of 4 · Payment" : "Step 2 of 4 · Details";
  window.scrollTo({ top: 0 });
}

const field = (name, label, value = "", { type = "text", autocomplete, help, attrs = "" } = {}) => `
  <div class="field">
    <label class="field__label" for="f-${name}">${label}</label>
    <input class="field__input" id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${autocomplete ? `autocomplete="${autocomplete}"` : ""} ${attrs}>
    ${help ? `<p class="field__help" id="f-${name}-help">${help}</p>` : ""}
  </div>`;

function renderDetails() {
  setStep("details");
  const a = details?.address || user.address || {};
  main.innerHTML = `
    <form class="checkout__form" novalidate data-details>
      <div class="form-error" tabindex="-1" hidden data-form-error></div>
      <section class="checkout__section">
        <header><h2 class="h3">Contact</h2><p class="body-s muted">Signed in as ${esc(user.email)}. After you pay, your order appears in your account under Orders.</p></header>
        ${field("address.phone", "Phone", a.phone, { type: "tel", autocomplete: "tel", help: "For delivery updates only.", attrs: 'inputmode="tel" required' })}
      </section>
      <section class="checkout__section">
        <header><h2 class="h3">Delivery address</h2></header>
        ${field("address.name", "Full name", a.name || user.name, { autocomplete: "name", attrs: "required" })}
        ${field("address.line1", "Address", a.line1, { autocomplete: "address-line1", attrs: "required" })}
        ${field("address.line2", "Apartment, floor (optional)", a.line2, { autocomplete: "address-line2" })}
        <div class="field-row field-row--stack" style="--cols:3">
          ${field("address.city", "City", a.city, { autocomplete: "address-level2", attrs: "required" })}
          <div class="field">
            <label class="field__label" for="f-address.state">State</label>
            <select class="field__input" id="f-address.state" name="address.state" autocomplete="address-level1" required>
              <option value="">Select</option>
              ${INDIAN_STATES.map((s) => `<option ${s === a.state ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
          ${field("address.postalCode", "PIN code", a.postalCode, { autocomplete: "postal-code", attrs: 'inputmode="numeric" maxlength="6" required' })}
        </div>
        <label class="choice"><input type="checkbox" name="saveAddress" ${details?.saveAddress ?? !user.address ? "checked" : ""}> Save this address to my account</label>
      </section>
      <section class="checkout__section">
        <header><h2 class="h3">Delivery</h2></header>
        <div class="delivery-option">
          <label class="choice"><input type="radio" name="delivery" checked> Standard delivery · 3–5 working days</label>
          <span class="price">${bag.shipping ? money(bag.shipping) : "Free"}</span>
        </div>
      </section>
      <button class="btn btn--primary btn--block" type="submit">Continue to payment</button>
    </form>`;

  const form = $("[data-details]");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const address = {
      name: data.get("address.name").trim(),
      phone: data.get("address.phone").trim(),
      line1: data.get("address.line1").trim(),
      line2: data.get("address.line2").trim() || undefined,
      city: data.get("address.city").trim(),
      state: data.get("address.state"),
      postalCode: data.get("address.postalCode").trim(),
    };
    // Quick checks for empty fields; the server performs full validation.
    const missing = {};
    const labels = { name: "Full name", phone: "Phone", line1: "Address", city: "City", state: "State", postalCode: "PIN code" };
    for (const [key, label] of Object.entries(labels)) if (!address[key]) missing[`address.${key}`] = `${label} is required.`;
    if (showFieldErrors(form, missing)) return;
    clearFieldErrors(form);
    details = { address, saveAddress: data.get("saveAddress") === "on" };
    renderReview();
  });
}

function renderReview() {
  setStep("payment");
  const a = details.address;
  const addressLine = [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.postalCode}`].filter(Boolean).join(", ");
  main.innerHTML = `
    <div class="review-rows">
      <div><span class="muted">Contact</span><span>${esc(user.email)} · ${esc(a.phone)}</span><a class="link link--inline" href="#details" data-edit>Change</a></div>
      <div><span class="muted">Ship to</span><span>${esc(addressLine)}</span><a class="link link--inline" href="#details" data-edit>Change</a></div>
      <div><span class="muted">Delivery</span><span>Standard · 3–5 working days · ${bag.shipping ? money(bag.shipping) : "Free"}</span><a class="link link--inline" href="#details" data-edit>Change</a></div>
    </div>
    <section class="checkout__section">
      <h2 class="h3">Payment</h2>
      <div class="pay-box">
        <p class="pay-box__head">${icon("lock")}Pay securely with Razorpay</p>
        <p class="body-s muted">A Razorpay window opens to complete payment by UPI, card or net banking. NOIRE never sees or stores your card details. Your order is confirmed only after Razorpay verifies the payment.</p>
      </div>
      <p class="notice">${icon("alert")}<span>Demo store: payments run in Razorpay test mode. No real money is charged and orders are not shipped.</span></p>
    </section>
    <div class="form-error" tabindex="-1" hidden data-form-error></div>
    <button class="btn btn--primary btn--block" type="button" data-pay>Pay ${money(bag.total)}</button>
    <p class="caption muted">By placing this order you agree to the <a class="link--inline" style="text-decoration:underline" href="terms.html">Terms of service</a> and <a class="link--inline" style="text-decoration:underline" href="privacy.html">Privacy policy</a>.</p>`;

  $("[data-pay]").addEventListener("click", pay);
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT;
    script.onload = resolve;
    script.onerror = () => reject(new ApiError(0, "The payment window couldn’t load. Check your connection and try again."));
    document.head.append(script);
  });
}

async function pay() {
  const button = $("[data-pay]");
  const error = $("[data-form-error]");
  showFormError(error, "");
  setBusy(button, true, "Preparing payment…");

  let order;
  try {
    [order] = await Promise.all([api("/api/payment/create-order", { method: "POST", body: details }), loadRazorpay()]);
    if (details.saveAddress) updateUser({ ...user, address: details.address });
  } catch (err) {
    setBusy(button, false);
    if (err.status === 400 && err.errors && Object.keys(err.errors).length) {
      renderDetails();
      showFieldErrors($("[data-details]"), err.errors);
      showFormError($("[data-form-error]"), "Please check your delivery details.");
      return;
    }
    if (err.status === 409) {
      showFormError(error, "Some items in your bag changed while you were checking out. Review your bag to continue.");
      error.insertAdjacentHTML("beforeend", '<a class="link" href="bag.html" style="margin-left:auto">Review bag</a>');
      return;
    }
    showFormError(error, err.message);
    return;
  }

  const checkout = new window.Razorpay({
    key: order.keyId,
    order_id: order.razorpayOrderId,
    amount: order.amount,
    currency: order.currency,
    name: "NOIRE",
    description: `Order ${order.number}`,
    prefill: order.prefill,
    theme: { color: "#000000" },
    handler: async (response) => {
      setBusy(button, true, "Confirming payment…");
      try {
        const paid = await api("/api/payment/verify", { method: "POST", body: response });
        location.replace(`order.html?id=${encodeURIComponent(paid.id)}&placed=1`);
      } catch (err) {
        setBusy(button, false);
        showFormError(error, `${err.message} Your payment reference is ${response.razorpay_payment_id}.`);
      }
    },
    modal: {
      ondismiss: () => {
        setBusy(button, false);
        toast("Payment cancelled. Your bag hasn’t changed.");
      },
    },
  });
  checkout.on("payment.failed", (response) => {
    setBusy(button, false);
    showFormError(error, `${response.error?.description || "The payment didn’t go through."} You haven’t been charged. Please try again.`);
  });
  checkout.open();
}

async function init() {
  if (!requireSignIn()) return;
  try {
    [bag, user] = await Promise.all([getBag(), api("/api/auth/me")]);
    updateUser(user);
  } catch (err) {
    main.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load checkout", text: err.message, action: { label: "Try again", href: "checkout.html" } });
    root.removeAttribute("aria-busy");
    return;
  }
  root.removeAttribute("aria-busy");

  if (!bag.lines.length) {
    main.innerHTML = stateBlock({ iconName: "bag", title: "Your bag is empty", text: "Add something you like, then come back to check out.", action: { label: "Shop all", href: "shop.html" } });
    return;
  }
  if (bag.hasIssues) {
    location.replace("bag.html");
    return;
  }
  renderSummary();
  renderDetails();

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-edit]") || (event.target.closest("[data-back]") && details && $("[data-pay]"))) {
      event.preventDefault();
      renderDetails();
    }
  });
}

init();
