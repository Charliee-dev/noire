import { initLayout } from "../layout.js";
import { initAccount } from "../account.js";
import { api } from "../api.js";
import { getWishlist } from "../wishlist.js";
import { $ } from "../ui.js";
import { esc, money, date, plural } from "../format.js";
import { stateBlock } from "../components.js";

initLayout();

const main = $("[data-account-main]");

function addressText(a) {
  return a ? [a.line1, a.line2, `${a.city}, ${a.state} ${a.postalCode}`].filter(Boolean).join(", ") : null;
}

async function init() {
  const user = await initAccount();
  if (!user) return;
  const [orders, saved] = await Promise.all([api("/api/orders"), getWishlist()]);
  const latest = orders[0];

  main.innerHTML = `
    <h2 class="h2">Hello, ${esc(user.name?.split(" ")[0] || "there")}</h2>
    <div class="panels">
      <section class="panel" aria-labelledby="p-order">
        <h3 class="label muted" id="p-order">Latest order</h3>
        ${latest
          ? `<p class="price">${esc(latest.number)} · ${date(latest.createdAt)}</p>
             <p class="body-s">${plural(latest.items.reduce((n, i) => n + i.qty, 0), "item")} · ${money(latest.total)}</p>
             <p class="body-s">Status: ${esc(latest.status)}</p>
             <a class="link link--inline" style="text-decoration:underline" href="order.html?id=${latest.id}">View order</a>`
          : `<p class="body-s muted">No orders yet.</p><a class="link link--inline" style="text-decoration:underline" href="shop.html">Start shopping</a>`}
      </section>
      <section class="panel" aria-labelledby="p-details">
        <h3 class="label muted" id="p-details">Account details</h3>
        <p class="price">${esc(user.name || "—")}</p>
        <p class="body-s">${esc(user.email)}</p>
        <span></span>
      </section>
      <section class="panel" aria-labelledby="p-address">
        <h3 class="label muted" id="p-address">Default address</h3>
        ${user.address ? `<p class="price">${esc(user.address.name)}</p><p class="body-s">${esc(addressText(user.address))}</p>` : '<p class="body-s muted">No saved address yet.</p>'}
        <a class="link link--inline" style="text-decoration:underline" href="address.html">${user.address ? "Manage address" : "Add an address"}</a>
      </section>
    </div>
    ${saved.length ? `
      <section style="display:grid;gap:var(--space-4)">
        <div class="section-head" style="margin:0"><h2 class="h3">Saved for later</h2><a class="link link--inline" style="text-decoration:underline" href="wishlist.html">View wishlist (${saved.length})</a></div>
        <div style="display:flex;gap:var(--space-4);flex-wrap:wrap">
          ${saved.slice(0, 4).map((p) => `<a href="product.html?slug=${esc(p.slug)}" aria-label="${esc(p.name)}"><img src="${esc(p.image.replace(/\.webp$/, "-sm.webp"))}" width="120" height="150" alt="" style="background:var(--bg-subtle)"></a>`).join("")}
        </div>
      </section>` : ""}`;
}

init()
  .catch((err) => (main.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load your account", text: err.message, action: { label: "Try again", href: "account.html" } })))
  .finally(() => main.removeAttribute("aria-busy"));
