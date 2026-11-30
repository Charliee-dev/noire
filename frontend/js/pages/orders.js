import { initLayout } from "../layout.js";
import { initAccount } from "../account.js";
import { api } from "../api.js";
import { $ } from "../ui.js";
import { esc, money, date, plural } from "../format.js";
import { stateBlock } from "../components.js";

initLayout();

const main = $("[data-account-main]");

async function init() {
  if (!(await initAccount())) return;
  const orders = await api("/api/orders");

  if (!orders.length) {
    main.innerHTML = `<h2 class="h2">Orders</h2>${stateBlock({ iconName: "bag", title: "No orders yet", text: "When you place an order it appears here with its status.", action: { label: "Shop all", href: "shop.html" } })}`;
    return;
  }

  main.innerHTML = `
    <h2 class="h2">Orders</h2>
    <table class="orders-table">
      <thead><tr>${["Order", "Date", "Items", "Status", "Total", ""].map((h) => `<th class="label muted" scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>
        ${orders.map((o) => `
          <tr>
            <td><a class="price" href="order.html?id=${o.id}">${esc(o.number)}</a></td>
            <td>${date(o.createdAt)}</td>
            <td><div class="thumbs">${o.items.slice(0, 3).map((i) => `<img src="${esc(i.image.replace(/\.webp$/, "-sm.webp"))}" width="48" height="60" alt="">`).join("")}<span class="caption muted">${plural(o.items.reduce((n, i) => n + i.qty, 0), "item")}</span></div></td>
            <td><span class="badge ${o.status === "Delivered" ? "" : "badge--inverse"}">${esc(o.status)}</span></td>
            <td class="price">${money(o.total)}</td>
            <td style="text-align:right"><a class="link link--inline" style="text-decoration:underline" href="order.html?id=${o.id}" aria-label="View order ${esc(o.number)}">View</a></td>
          </tr>`).join("")}
      </tbody>
    </table>`;
}

init()
  .catch((err) => (main.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load your orders", text: err.message, action: { label: "Try again", href: "orders.html" } })))
  .finally(() => main.removeAttribute("aria-busy"));
