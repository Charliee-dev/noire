/**
 * One bag API for the whole site.
 *
 * Signed in: the server owns the bag and prices it.
 * Signed out: selections are kept in localStorage and priced for display
 * from live product data and the store config; nothing is charged from
 * these numbers. On sign-in the guest bag is merged into the account.
 *
 * Every function resolves to the same summary shape the API returns:
 * { lines, itemCount, subtotal, shipping, total, hasIssues, freeShippingThreshold }
 */
import { api, ApiError } from "./api.js";
import { isSignedIn } from "./session.js";
import { getProducts, getStoreConfig, stockFor } from "./catalogue.js";

const GUEST_KEY = "noire.bag";
const MAX_QTY = 10;

const readGuest = () => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_KEY));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};
const writeGuest = (items) => localStorage.setItem(GUEST_KEY, JSON.stringify(items));
const guestId = ({ productId, colour, size }) => `${productId}~${colour}~${size}`;

function announce(summary) {
  document.dispatchEvent(new CustomEvent("bag:change", { detail: summary }));
  return summary;
}

async function priceGuest(items) {
  const [products, config] = await Promise.all([getProducts(), getStoreConfig()]);
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = items.map((item) => {
    const product = byId.get(item.productId);
    const colour = product?.colours.find((c) => c.slug === item.colour);
    const available = product && colour ? stockFor(product, item.colour, item.size) : 0;
    let issue;
    if (!product || !colour || !product.sizes.includes(item.size)) issue = "unavailable";
    else if (available === 0) issue = "sold_out";
    else if (available < item.qty) issue = "insufficient_stock";
    return {
      id: guestId(item),
      productId: item.productId,
      slug: product?.slug,
      name: product?.name ?? "Unavailable item",
      colour: item.colour,
      colourName: colour?.name,
      size: item.size,
      qty: item.qty,
      image: colour?.image ?? product?.image,
      unitPrice: product?.price ?? 0,
      lineTotal: (product?.price ?? 0) * item.qty,
      available,
      issue,
    };
  });

  const subtotal = lines.filter((l) => !l.issue).reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = subtotal === 0 || subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;
  return {
    lines,
    itemCount: lines.reduce((n, l) => n + l.qty, 0),
    subtotal,
    shipping,
    total: subtotal + shipping,
    hasIssues: lines.some((l) => l.issue),
    freeShippingThreshold: config.freeShippingThreshold,
  };
}

export async function getBag() {
  return announce(isSignedIn() ? await api("/api/cart") : await priceGuest(readGuest()));
}

/** Cheap count for the header badge; avoids pricing on every page view for guests. */
export async function getBagCount() {
  if (!isSignedIn()) return readGuest().reduce((n, i) => n + i.qty, 0);
  return (await api("/api/cart")).itemCount;
}

export async function addToBag({ product, colour, size, qty = 1 }) {
  if (isSignedIn()) {
    return announce(await api("/api/cart/items", { method: "POST", body: { productId: product.id, colour, size, qty } }));
  }

  const items = readGuest();
  const existing = items.find((i) => i.productId === product.id && i.colour === colour && i.size === size);
  const next = (existing?.qty || 0) + qty;
  const available = stockFor(product, colour, size);
  if (next > available) {
    throw new ApiError(409, available === 0 ? "This size is sold out." : `Only ${available} left in this size.`);
  }
  if (next > MAX_QTY) throw new ApiError(409, `You can add up to ${MAX_QTY} of one item.`);
  if (existing) existing.qty = next;
  else items.push({ productId: product.id, colour, size, qty });
  writeGuest(items);
  return announce(await priceGuest(items));
}

export async function setQuantity(lineId, qty) {
  if (isSignedIn()) {
    return announce(await api(`/api/cart/items/${lineId}`, { method: "PATCH", body: { qty } }));
  }
  const items = readGuest();
  const item = items.find((i) => guestId(i) === lineId);
  if (item) {
    const products = await getProducts();
    const product = products.find((p) => p.id === item.productId);
    const available = product ? stockFor(product, item.colour, item.size) : 0;
    if (qty > available) throw new ApiError(409, `Only ${available} left in this size.`);
    item.qty = qty;
    writeGuest(items);
  }
  return announce(await priceGuest(items));
}

export async function removeLine(lineId) {
  if (isSignedIn()) return announce(await api(`/api/cart/items/${lineId}`, { method: "DELETE" }));
  const items = readGuest().filter((i) => guestId(i) !== lineId);
  writeGuest(items);
  return announce(await priceGuest(items));
}

/** Called right after sign-in or sign-up. */
export async function mergeGuestBag() {
  const items = readGuest();
  if (!items.length) return;
  await api("/api/cart/merge", { method: "POST", body: { items } });
  localStorage.removeItem(GUEST_KEY);
}
