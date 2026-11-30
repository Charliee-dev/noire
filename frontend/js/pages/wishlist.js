import { initLayout, syncHearts } from "../layout.js";
import { initAccount } from "../account.js";
import { getProducts } from "../catalogue.js";
import { getWishlist, toggleSaved } from "../wishlist.js";
import { $, toast } from "../ui.js";
import { productCard, stateBlock } from "../components.js";

initLayout();

const main = $("[data-account-main]");

async function render() {
  const [saved, catalogue] = await Promise.all([getWishlist(), getProducts()]);
  if (!saved.length) {
    main.innerHTML = `<h2 class="h2">Wishlist</h2>${stateBlock({ iconName: "heart", title: "Nothing saved yet", text: "Tap the heart on any product to keep it here for later.", action: { label: "Shop all", href: "shop.html" } })}`;
    return;
  }
  // Render full product data (colours, stock) so cards match the shop exactly.
  const products = saved.map((s) => catalogue.find((p) => p.id === s.id)).filter(Boolean);
  main.innerHTML = `
    <h2 class="h2">Wishlist (${products.length})</h2>
    <div class="wish-grid">
      ${products.map((p) => `
        <div class="wish-item">
          ${productCard(p, { showNew: false })}
          <a class="btn btn--secondary btn--block" href="product.html?slug=${p.slug}">Choose size</a>
          <button class="link link--muted" type="button" data-remove="${p.id}" style="justify-self:start">Remove</button>
        </div>`).join("")}
    </div>`;
  syncHearts(main);
}

main.addEventListener("click", async (event) => {
  const remove = event.target.closest("[data-remove]");
  if (!remove) return;
  remove.disabled = true;
  try {
    await toggleSaved(remove.dataset.remove);
    toast("Removed from your wishlist");
    await render();
  } catch (err) {
    toast(err.message, { tone: "error" });
    remove.disabled = false;
  }
});

// Un-hearting a card also removes it; re-render once the change is saved.
document.addEventListener("wishlist:change", () => render().catch(() => {}));

(async () => {
  if (!(await initAccount())) return;
  await render();
})()
  .catch((err) => (main.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load your wishlist", text: err.message, action: { label: "Try again", href: "wishlist.html" } })))
  .finally(() => main.removeAttribute("aria-busy"));
