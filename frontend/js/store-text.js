/**
 * Replaces `<span data-config="freeShippingThreshold">` placeholders with
 * live values from GET /api/config. The HTML keeps readable fallback text
 * for the moment before the API answers.
 */
import { getStoreConfig } from "./catalogue.js";
import { money } from "./format.js";
import { $$ } from "./ui.js";

export async function applyConfigText(root = document) {
  const spans = $$("[data-config]", root);
  if (!spans.length) return;
  try {
    const config = await getStoreConfig();
    for (const span of spans) {
      const value = config[span.dataset.config];
      if (typeof value === "number") span.textContent = money(value);
    }
  } catch {
    /* keep the fallback text */
  }
}
