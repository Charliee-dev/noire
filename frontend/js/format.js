const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const longDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const shortDateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

/** 3990 → "₹3,990" */
export const money = (amount) => rupees.format(amount);
export const date = (value) => longDate.format(new Date(value));
export const dateTime = (value) => shortDateTime.format(new Date(value));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Escapes text before it is placed in an HTML template. */
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

/**
 * Adds `n` working days (Mon–Fri) to a date. Used for delivery estimates
 * so the copy matches the "3–5 working days" promise.
 */
export function addWorkingDays(from, n) {
  const d = new Date(from);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return d;
}
