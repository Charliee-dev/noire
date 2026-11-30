import { initLayout, bindLineControls } from "../layout.js";
import { getBag } from "../bag.js";
import { bagLine, summaryRows, stateBlock } from "../components.js";
import { $ } from "../ui.js";
import { money, plural } from "../format.js";
import { icon } from "../icons.js";

initLayout();

const root = $("[data-bag]");
const count = $("[data-count]");

function render(bag) {
  count.textContent = bag.itemCount ? plural(bag.itemCount, "item") : "";
  if (!bag.lines.length) {
    root.innerHTML = stateBlock({
      iconName: "bag",
      title: "Your bag is empty",
      text: "Pieces you add are saved here, and in your account when you’re signed in.",
      action: { label: "Shop all", href: "shop.html" },
    });
    return;
  }

  const remaining = bag.freeShippingThreshold - bag.subtotal;
  const shippingNote = bag.shipping === 0
    ? "Your order qualifies for free shipping."
    : `Add ${money(remaining)} more to get free shipping.`;

  root.innerHTML = `
    <div class="bag-layout">
      <div class="bag-layout__main">
        <ul class="bag-list" role="list">${bag.lines.map((l) => bagLine(l)).join("")}</ul>
        <p class="notice" style="background:none;padding-inline:0">${icon("truck")}${shippingNote}</p>
      </div>
      <aside class="bag-layout__side" aria-label="Order summary">
        <div class="summary">
          <h2 class="h3">Order summary</h2>
          ${summaryRows(bag)}
          <p class="caption muted">Prices include GST.</p>
        </div>
        ${bag.hasIssues ? `<p class="form-error">${icon("alert")}<span>Some items have changed. Update them to continue.</span></p>` : ""}
        <a class="btn btn--primary btn--block" href="checkout.html" ${bag.hasIssues ? 'aria-disabled="true" data-blocked' : ""}>Checkout · ${money(bag.total)}</a>
        <p class="secure-note">${icon("lock", "icon icon--sm")}Secure payment by Razorpay · UPI, cards, net banking</p>
        <a class="link" href="shop.html" style="justify-self:start">Continue shopping</a>
      </aside>
    </div>`;
}

bindLineControls(root, render);

getBag()
  .then(render)
  .catch((err) => {
    root.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load your bag", text: err.message, action: { label: "Try again", href: "bag.html" } });
  })
  .finally(() => root.removeAttribute("aria-busy"));
