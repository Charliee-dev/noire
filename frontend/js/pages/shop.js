/**
 * Shop listing. Category and search come from the URL (shareable links);
 * colour and price filters and the sort order are applied in the browser
 * over the category's products, so every change is instant.
 */
import { initLayout, syncHearts } from "../layout.js";
import { getProducts, CATEGORIES, categoryName } from "../catalogue.js";
import { productCard, skeletonCards, stateBlock } from "../components.js";
import { $, $$, openDialog, params } from "../ui.js";
import { esc, plural } from "../format.js";

initLayout();

/** Colour families group colourways so the filter stays short. */
const FAMILIES = {
  Neutrals: ["sand", "black", "white", "stone", "ecru", "charcoal", "ivory-navy"],
  Blues: ["pale-blue", "navy", "ivory-navy"],
  Greens: ["olive"],
  Browns: ["tobacco"],
  Reds: ["oxblood-ivory"],
};
const PRICE_BANDS = [
  { id: "under-3500", label: "Under ₹3,500", test: (p) => p.price < 3500 },
  { id: "3500-4500", label: "₹3,500 – ₹4,500", test: (p) => p.price >= 3500 && p.price <= 4500 },
  { id: "over-4500", label: "Over ₹4,500", test: (p) => p.price > 4500 },
];
const SORTS = {
  recommended: () => 0,
  newest: (a, b) => Number(b.isNewArrival) - Number(a.isNewArrival),
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
};

const query = params();
const category = CATEGORIES.some((c) => c.slug === query.get("category")) ? query.get("category") : null;
const q = (query.get("q") || "").trim().slice(0, 60);
const state = { colours: new Set(), prices: new Set(), sort: "recommended" };
let products = [];

const grid = $("[data-grid]");
const count = $("[data-count]");
const end = $("[data-end]");
const filterButton = $("[data-open-filters]");
const dialog = $("#filter-dialog");

// ---- Heading, breadcrumb and tabs reflect the URL ----
const title = q ? `Results for “${q}”` : categoryName(category) || "Shop all";
$("[data-title]").textContent = title;
$("[data-crumb]").textContent = q ? "Search" : categoryName(category) || "Shop all";
document.title = `${q ? `Search: ${q}` : categoryName(category) || "Shop all"} — NOIRE`;
$("[data-tabs]").innerHTML = [{ slug: null, name: "All" }, ...CATEGORIES]
  .map((c) => {
    const href = c.slug ? `shop.html?category=${c.slug}` : "shop.html";
    const current = !q && c.slug === category;
    return `<a href="${href}" ${current ? 'aria-current="page"' : ""}>${esc(c.name)}</a>`;
  })
  .join("");

// ---- Filtering ----
const matchesColour = (p) => !state.colours.size || p.colours.some((c) => [...state.colours].some((f) => FAMILIES[f].includes(c.slug)));
const matchesPrice = (p) => !state.prices.size || PRICE_BANDS.some((b) => state.prices.has(b.id) && b.test(p));
const visible = (list = products) => list.filter((p) => matchesColour(p) && matchesPrice(p));

function render() {
  const list = visible().sort(SORTS[state.sort]);
  count.textContent = plural(list.length, "product");
  filterButton.dataset.count = state.colours.size + state.prices.size;

  if (!list.length) {
    end.hidden = true;
    grid.innerHTML = `<div style="grid-column:1/-1">${stateBlock({
      title: q ? `Nothing matches “${q}”` : "No products match these filters",
      text: q ? "Try a broader word, like “linen” or “shirt”." : "Try removing a filter.",
      action: q ? { label: "Shop all", href: "shop.html" } : { label: "Clear filters", id: "clear" },
    })}</div>`;
    return;
  }
  grid.innerHTML = list.map((p, i) => productCard(p, { eager: i < 4 })).join("");
  end.hidden = false;
  end.textContent = `You’ve seen all ${plural(list.length, "product")}`;
  syncHearts(grid);
}

function renderFilterGroups() {
  const groups = [
    ["Colour", "colour", Object.keys(FAMILIES).map((f) => ({ id: f, label: f, n: products.filter((p) => p.colours.some((c) => FAMILIES[f].includes(c.slug))).length }))],
    ["Price", "price", PRICE_BANDS.map((b) => ({ id: b.id, label: b.label, n: products.filter(b.test).length }))],
  ];
  $("[data-filter-groups]").innerHTML = groups
    .map(([legend, name, options]) => `
      <div class="filter-group">
        <fieldset>
          <legend class="label muted">${legend}</legend>
          ${options.filter((o) => o.n > 0).map((o) => `
            <label class="choice"><input type="checkbox" name="${name}" value="${esc(o.id)}" ${(name === "colour" ? state.colours : state.prices).has(o.id) ? "checked" : ""}> ${esc(o.label)} (${o.n})</label>`).join("")}
        </fieldset>
      </div>`)
    .join("");
  updateApplyLabel();
}

function readForm() {
  const form = $("[data-filter-form]");
  return {
    colours: new Set($$('input[name="colour"]:checked', form).map((i) => i.value)),
    prices: new Set($$('input[name="price"]:checked', form).map((i) => i.value)),
  };
}

function updateApplyLabel() {
  const draft = readForm();
  const n = products.filter((p) => {
    const colourOk = !draft.colours.size || p.colours.some((c) => [...draft.colours].some((f) => FAMILIES[f].includes(c.slug)));
    const priceOk = !draft.prices.size || PRICE_BANDS.some((b) => draft.prices.has(b.id) && b.test(p));
    return colourOk && priceOk;
  }).length;
  const apply = $("[data-apply-filters]");
  apply.textContent = `Show ${plural(n, "product")}`;
  apply.disabled = n === 0;
}

filterButton.addEventListener("click", () => {
  renderFilterGroups();
  openDialog(dialog);
});
dialog.addEventListener("change", updateApplyLabel);
dialog.addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) dialog.close();
});
$("[data-clear-filters]").addEventListener("click", () => {
  $$("input[type=checkbox]", dialog).forEach((i) => (i.checked = false));
  updateApplyLabel();
});
$("[data-filter-form]").addEventListener("submit", () => {
  Object.assign(state, readForm());
  render();
});
$("[data-sort]").addEventListener("change", (event) => {
  state.sort = event.target.value;
  render();
});
grid.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="clear"]')) {
    state.colours.clear();
    state.prices.clear();
    render();
  }
});

// ---- Load ----
async function load() {
  grid.setAttribute("aria-busy", "true");
  grid.innerHTML = skeletonCards(8);
  count.textContent = "Loading products…";
  try {
    products = await getProducts({ category, q });
    render();
  } catch (err) {
    count.textContent = "";
    grid.innerHTML = `<div style="grid-column:1/-1">${stateBlock({
      iconName: "alert",
      title: "We couldn’t load the collection",
      text: `${err.message} Your bag is safe.`,
      action: { label: "Try again", id: "retry" },
    })}</div>`;
  } finally {
    grid.removeAttribute("aria-busy");
  }
}
grid.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="retry"]')) load();
});
load();
