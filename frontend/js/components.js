/** HTML renderers for repeated components. All dynamic text is escaped. */
import { esc, money, plural } from "./format.js";
import { imageAttrs } from "./catalogue.js";
import { icon } from "./icons.js";

const CARD_SIZES = "(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw";

export function productCard(product, { colour, eager = false, showNew = true } = {}) {
  const active = product.colours.find((c) => c.slug === colour) || product.colours[0];
  const url = `product.html?slug=${encodeURIComponent(product.slug)}${colour ? `&colour=${encodeURIComponent(active.slug)}` : ""}`;
  const meta = product.colours.length > 1 ? plural(product.colours.length, "colour") : product.colours[0].name;
  const soldOut = product.stock === 0;

  return `
    <article class="card">
      <div class="card__media">
        <img ${imageAttrs(active.image, CARD_SIZES)} width="480" height="600"
             alt="${esc(product.name)} in ${esc(active.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
        ${soldOut ? '<span class="badge badge--muted card__badge">Sold out</span>' : showNew && product.isNewArrival ? '<span class="badge card__badge">New</span>' : ""}
        <button class="card__wish" type="button" data-wish="${esc(product.id)}" aria-pressed="false"
                aria-label="Save ${esc(product.name)} to your wishlist">${icon("heart")}</button>
      </div>
      <div class="card__body">
        <h3 class="card__name"><a href="${url}">${esc(product.name)}</a></h3>
        <p class="card__meta card__meta--colours">${esc(meta)}</p>
        ${product.colours.length > 1 ? `<div class="card__swatches swatches" aria-hidden="true">${product.colours
          .map((c) => `<span class="swatch swatch--sm" style="--swatch:${esc(c.hex)}" ${c.slug === active.slug ? 'aria-current="true"' : ""}></span>`)
          .join("")}</div>` : ""}
        <p class="price">${money(product.price)}</p>
      </div>
    </article>`;
}

export function skeletonCards(count) {
  return Array.from({ length: count }, () => `
    <div class="card" aria-hidden="true">
      <div class="card__media skeleton"></div>
      <div class="card__body"><div class="skeleton-line skeleton" style="width:75%"></div><div class="skeleton-line skeleton" style="width:35%"></div></div>
    </div>`).join("");
}

export function stateBlock({ iconName, title, text, action }) {
  return `
    <div class="state">
      ${iconName ? icon(iconName) : ""}
      <h2 class="h2">${esc(title)}</h2>
      ${text ? `<p>${esc(text)}</p>` : ""}
      ${action ? (action.href
        ? `<a class="btn btn--primary" href="${esc(action.href)}">${esc(action.label)}</a>`
        : `<button class="btn btn--primary" type="button" data-action="${esc(action.id)}">${esc(action.label)}</button>`) : ""}
    </div>`;
}

const ISSUE_TEXT = {
  unavailable: "No longer available. Please remove it.",
  sold_out: "Sold out in this size. Please remove it.",
  insufficient_stock: (l) => `Only ${l.available} left. Reduce the quantity to continue.`,
};

export function bagLine(line, { compact = false } = {}) {
  const issue = ISSUE_TEXT[line.issue];
  const variant = [line.colourName, line.size && (/^\d+$/.test(line.size) ? `Waist ${line.size}` : `Size ${line.size}`)].filter(Boolean).join(" · ");
  const href = line.slug ? `product.html?slug=${encodeURIComponent(line.slug)}&colour=${encodeURIComponent(line.colour)}` : null;
  const max = Math.min(10, line.available || line.qty);

  return `
    <li class="line" data-line="${esc(line.id)}">
      <a class="line__media" ${href ? `href="${href}"` : 'aria-disabled="true"'} tabindex="-1" aria-hidden="true">
        ${line.image ? `<img src="${esc(line.image.replace(/\.webp$/, "-sm.webp"))}" width="96" height="120" alt="" loading="lazy">` : ""}
      </a>
      <div class="line__body">
        <div class="line__top">
          <h3 class="line__name">${href ? `<a href="${href}">${esc(line.name)}</a>` : esc(line.name)}</h3>
          <p class="price">${money(line.lineTotal)}</p>
        </div>
        <p class="body-s muted">${esc(variant)}</p>
        ${line.qty > 1 && !compact ? `<p class="caption muted">${money(line.unitPrice)} each</p>` : ""}
        ${issue ? `<p class="line__issue">${esc(typeof issue === "function" ? issue(line) : issue)}</p>` : ""}
        <div class="line__actions">
          <div class="qty" role="group" aria-label="Quantity for ${esc(line.name)}">
            <button type="button" data-qty="-1" aria-label="Decrease quantity" ${line.qty <= 1 ? "disabled" : ""}>${icon("minus", "icon icon--sm")}</button>
            <output aria-live="polite">${line.qty}</output>
            <button type="button" data-qty="1" aria-label="Increase quantity" ${line.qty >= max ? "disabled" : ""}>${icon("plus", "icon icon--sm")}</button>
          </div>
          <button class="link" type="button" data-remove>Remove</button>
        </div>
      </div>
    </li>`;
}

export function summaryRows(bag) {
  const shipping = bag.shipping === 0 ? (bag.subtotal > 0 ? "Free" : "—") : money(bag.shipping);
  return `
    <div class="summary__row"><span>Subtotal</span><span class="price">${money(bag.subtotal)}</span></div>
    <div class="summary__row"><span>Shipping</span><span>${shipping}</span></div>
    <div class="summary__row summary__row--total"><span>Total</span><span class="price">${money(bag.total)}</span></div>`;
}
