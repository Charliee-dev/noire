/** Wishlist for signed-in customers; guests are invited to sign in. */
import { api } from "./api.js";
import { isSignedIn } from "./session.js";

let ids = null;

export async function getWishlist() {
  if (!isSignedIn()) return [];
  const products = await api("/api/wishlist");
  ids = new Set(products.map((p) => p.id));
  return products;
}

export async function isSaved(productId) {
  if (!isSignedIn()) return false;
  if (!ids) await getWishlist();
  return ids.has(productId);
}

/** Returns the new saved state. */
export async function toggleSaved(productId) {
  if (!ids) await getWishlist();
  const saved = ids.has(productId);
  const products = await api(`/api/wishlist/${productId}`, { method: saved ? "DELETE" : "PUT" });
  ids = new Set(products.map((p) => p.id));
  return !saved;
}
