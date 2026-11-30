/** Read access to products, the storefront config and image sources. */
import { api } from "./api.js";

const cache = new Map();
function cached(key, load) {
  if (!cache.has(key)) cache.set(key, load().catch((err) => {
    cache.delete(key);
    throw err;
  }));
  return cache.get(key);
}

export const CATEGORIES = [
  { slug: "shirts", name: "Shirts" },
  { slug: "polos-knits", name: "Polos & Knits" },
  { slug: "trousers", name: "Trousers" },
];
export const categoryName = (slug) => CATEGORIES.find((c) => c.slug === slug)?.name;

export function getProducts({ category, q } = {}) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  const query = params.toString();
  return cached(`products?${query}`, () => api(`/api/products${query ? `?${query}` : ""}`));
}

export const getProduct = (slug) => cached(`product:${slug}`, () => api(`/api/products/${encodeURIComponent(slug)}`));

/** Business rules (shipping threshold, fee, Razorpay key) come from the API, never hard-coded. */
export const getStoreConfig = () => cached("config", () => api("/api/config"));

/** Product images ship in two widths; cards use the small one on narrow screens. */
export function imageAttrs(path, sizes) {
  const small = path.replace(/\.webp$/, "-sm.webp");
  return `src="${path}" srcset="${small} 480w, ${path} 960w" sizes="${sizes}"`;
}

export const stockFor = (product, colour, size) =>
  product.inventory.find((row) => row.colour === colour && row.size === size)?.qty ?? 0;
