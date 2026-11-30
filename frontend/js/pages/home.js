import { initLayout, syncHearts } from "../layout.js";
import { getProducts } from "../catalogue.js";
import { productCard, skeletonCards } from "../components.js";
import { applyConfigText } from "../store-text.js";
import { $ } from "../ui.js";
import { esc } from "../format.js";

initLayout();
applyConfigText();

const grid = $("[data-new-arrivals]");
grid.innerHTML = skeletonCards(4);

getProducts()
  .then((products) => {
    // New arrivals first, then the rest of the range in display order.
    const ordered = [...products.filter((p) => p.isNewArrival), ...products.filter((p) => !p.isNewArrival)];
    grid.innerHTML = ordered.slice(0, 4).map((p) => productCard(p)).join("");
    syncHearts(grid);
  })
  .catch((err) => {
    grid.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  })
  .finally(() => grid.removeAttribute("aria-busy"));
