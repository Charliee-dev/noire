import { initLayout, showBag, syncHearts } from "../layout.js";
import { getProduct, getProducts, getStoreConfig, imageAttrs, stockFor, categoryName } from "../catalogue.js";
import { addToBag } from "../bag.js";
import { isSaved, toggleSaved } from "../wishlist.js";
import { isSignedIn } from "../session.js";
import { productCard, stateBlock } from "../components.js";
import { $, $$, openDialog, closeOnBackdrop, toast, params, setBusy } from "../ui.js";
import { esc, money } from "../format.js";
import { icon } from "../icons.js";

initLayout();

/** Garment measurements (cm), taken flat and doubled; trousers by waist size. */
const SIZE_GUIDES = {
  tops: {
    title: "Shirts, polos & knits",
    columns: ["Size", "Chest", "Length", "Fits chest"],
    rows: [["XS", 104, 70, "86–91"], ["S", 110, 72, "91–96"], ["M", 116, 74, "96–101"], ["L", 122, 76, "101–106"], ["XL", 128, 78, "106–112"], ["XXL", 134, 80, "112–118"]],
    note: "Garment measurements in cm, taken flat and doubled. Between sizes? Size down for a closer fit; the cut is relaxed.",
  },
  trousers: {
    title: "Trousers",
    columns: ["Size", "Waist", "Hip", "Inside leg"],
    rows: [["28", 72, 102, 82], ["30", 77, 106, 82], ["32", 82, 110, 82], ["34", 87, 114, 82], ["36", 92, 118, 82], ["38", 97, 122, 82]],
    note: "Garment measurements in cm. Hems are left unfinished at 82 cm so they can be taken up to your length.",
  },
};

/** The same photo, cropped in on construction details. */
const DETAIL_VIEWS = [
  { label: "Collar and placket", focus: "50% 16%" },
  { label: "Fabric", focus: "38% 52%" },
  { label: "Hem and cuff", focus: "50% 86%" },
];

const root = $("[data-product]");
const slug = params().get("slug");
let product;
let colour;
let size = null;

function stockNote() {
  if (!size) return { text: "Choose a size to see availability", tone: "out" };
  const n = stockFor(product, colour.slug, size);
  if (n === 0) return { text: "Sold out in this size", tone: "out" };
  if (n <= 3) return { text: `Only ${n} left · Ships in 1–2 working days`, tone: "low" };
  return { text: "In stock · Ships in 1–2 working days", tone: "ok" };
}

function render(config) {
  const guide = product.category === "trousers" ? SIZE_GUIDES.trousers : SIZE_GUIDES.tops;
  const sizeLabel = product.category === "trousers" ? "Waist" : "Size";
  const details = product.details.length ? `<ul style="padding-left:1.1em">${product.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : "";

  root.innerHTML = `
    <div class="pdp">
      <div class="gallery" aria-label="Product images" tabindex="0">
        <figure><img ${imageAttrs(colour.image, "(max-width: 767px) 100vw, 33vw")} width="960" height="1200" fetchpriority="high" alt="${esc(product.name)} in ${esc(colour.name)}, front view"></figure>
        ${DETAIL_VIEWS.map((v) => `<figure style="--focus:${v.focus}"><img src="${colour.image}" width="960" height="1200" loading="lazy" alt="${esc(v.label)} of the ${esc(product.name)}"></figure>`).join("")}
      </div>

      <div class="purchase">
        <div class="purchase__title">
          ${product.isNewArrival ? '<span class="badge" style="justify-self:start">New</span>' : ""}
          <h1 class="h1">${esc(product.name)}</h1>
          <p class="purchase__price"><span class="price">${money(product.price)}</span><span class="caption muted">Inclusive of GST</span></p>
        </div>

        <div class="option">
          <p class="option__label"><span><span class="label muted">Colour</span> <span class="body-s" data-colour-name>${esc(colour.name)}</span></span></p>
          <div class="swatches" role="radiogroup" aria-label="Colour">
            ${product.colours.map((c) => `<button type="button" class="swatch" role="radio" style="--swatch:${esc(c.hex)}" data-colour="${esc(c.slug)}" aria-checked="${c.slug === colour.slug}" aria-label="${esc(c.name)}"></button>`).join("")}
          </div>
        </div>

        <div class="option">
          <p class="option__label"><span class="label muted" id="size-label">${sizeLabel}</span><button class="link link--inline body-s" type="button" data-open-guide style="text-decoration:underline;text-underline-offset:3px">Size guide</button></p>
          <div class="sizes" role="radiogroup" aria-labelledby="size-label" data-sizes></div>
          <p class="stock-note" data-stock aria-live="polite"></p>
        </div>

        <div class="buy">
          <button class="btn btn--primary" type="button" data-add>Add to bag · ${money(product.price)}</button>
          <button class="wish-toggle" type="button" data-wish-toggle aria-pressed="false" aria-label="Save to wishlist">${icon("heart")}</button>
        </div>

        <ul class="service-notes" role="list">
          <li>${icon("truck")}Free shipping on orders over ${money(config.freeShippingThreshold)}</li>
          <li>${icon("return")}Free returns within 14 days</li>
        </ul>

        <p>${esc(product.description)}</p>

        <div class="accordion">
          <details open><summary>Details &amp; fit</summary><div class="accordion__body">${details}</div></details>
          <details><summary>Materials &amp; care</summary><div class="accordion__body"><p>${esc(product.material)}.</p><p>${esc(product.care)}</p></div></details>
          <details><summary>Shipping &amp; returns</summary><div class="accordion__body"><p>Free shipping on orders of ${money(config.freeShippingThreshold)} or more, otherwise ${money(config.shippingFee)}. Delivered in 3–5 working days. Free returns within 14 days.</p></div></details>
        </div>
      </div>
    </div>`;

  $("[data-size-guide]").innerHTML = `
    <p class="label muted" style="margin-bottom:var(--space-3)">${guide.title}</p>
    <table class="orders-table" style="font-variant-numeric:tabular-nums">
      <thead><tr>${guide.columns.map((c) => `<th class="label muted" scope="col">${c}</th>`).join("")}</tr></thead>
      <tbody>${guide.rows.map((r) => `<tr>${r.map((v, i) => (i === 0 ? `<th scope="row" style="text-align:left;font-weight:500">${v}</th>` : `<td>${v}</td>`)).join("")}</tr>`).join("")}</tbody>
    </table>
    <p class="caption muted" style="margin-top:var(--space-4)">${guide.note}</p>`;

  renderSizes();
}

function renderSizes() {
  $("[data-sizes]").innerHTML = product.sizes
    .map((s) => {
      const n = stockFor(product, colour.slug, s);
      return `<button type="button" class="size" role="radio" data-size="${esc(s)}" aria-checked="${s === size}" ${n === 0 ? 'disabled aria-disabled="true"' : ""} aria-label="${esc(s)}${n === 0 ? ", sold out" : ""}">${esc(s)}</button>`;
    })
    .join("");
  const note = stockNote();
  const el = $("[data-stock]");
  el.textContent = note.text;
  el.dataset.tone = note.tone;
}

function selectColour(slug) {
  colour = product.colours.find((c) => c.slug === slug) || product.colours[0];
  if (size && stockFor(product, colour.slug, size) === 0) size = null;
  const url = new URL(location.href);
  url.searchParams.set("colour", colour.slug);
  history.replaceState(null, "", url);

  const front = $(".gallery figure:first-child img", root);
  front.outerHTML = `<img ${imageAttrs(colour.image, "(max-width: 767px) 100vw, 33vw")} width="960" height="1200" alt="${esc(product.name)} in ${esc(colour.name)}, front view">`;
  $$(".gallery figure:not(:first-child) img", root).forEach((img) => (img.src = colour.image));
  $$("[data-colour]", root).forEach((b) => b.setAttribute("aria-checked", String(b.dataset.colour === colour.slug)));
  $("[data-colour-name]", root).textContent = colour.name;
  renderSizes();
}

function bindEvents() {
  root.addEventListener("click", async (event) => {
    const colourBtn = event.target.closest("[data-colour]");
    if (colourBtn) return selectColour(colourBtn.dataset.colour);

    const sizeBtn = event.target.closest("[data-size]");
    if (sizeBtn && !sizeBtn.disabled) {
      size = sizeBtn.dataset.size;
      return renderSizes();
    }

    if (event.target.closest("[data-open-guide]")) return openDialog($("#size-guide"));

    const add = event.target.closest("[data-add]");
    if (add) {
      if (!size) {
        const el = $("[data-stock]");
        el.textContent = `Choose a ${product.category === "trousers" ? "waist size" : "size"} first`;
        el.dataset.tone = "low";
        $("[data-size]:not(:disabled)", root)?.focus();
        return;
      }
      setBusy(add, true, "Adding…");
      try {
        await addToBag({ product, colour: colour.slug, size });
        showBag({ note: `${product.name} added to your bag` });
      } catch (err) {
        toast(err.message, { tone: "error" });
      } finally {
        setBusy(add, false);
      }
    }

    const wish = event.target.closest("[data-wish-toggle]");
    if (wish) {
      if (!isSignedIn()) {
        toast("Sign in to save pieces to your wishlist.", { action: { label: "Sign in", href: `signin.html?next=${encodeURIComponent(`product.html?slug=${product.slug}`)}` } });
        return;
      }
      try {
        const saved = await toggleSaved(product.id);
        wish.setAttribute("aria-pressed", String(saved));
        toast(saved ? "Saved to your wishlist" : "Removed from your wishlist");
      } catch (err) {
        toast(err.message, { tone: "error" });
      }
    }
  });

  const guide = $("#size-guide");
  closeOnBackdrop(guide);
  guide.addEventListener("click", (event) => event.target.closest("[data-close]") && guide.close());
}

async function renderRelated() {
  const all = await getProducts();
  // Other categories first, so a shirt suggests trousers and knitwear.
  const others = all.filter((p) => p.id !== product.id);
  const related = [...others.filter((p) => p.category !== product.category), ...others.filter((p) => p.category === product.category)].slice(0, 4);
  $("[data-related-grid]").innerHTML = related.map((p) => productCard(p, { showNew: false })).join("");
  $("[data-related]").hidden = false;
  syncHearts($("[data-related]"));
}

async function load() {
  if (!slug) {
    location.replace("shop.html");
    return;
  }
  try {
    const [loaded, config] = await Promise.all([getProduct(slug), getStoreConfig()]);
    product = loaded;
    colour = product.colours.find((c) => c.slug === params().get("colour")) || product.colours[0];
    document.title = `${product.name} — NOIRE`;
    $('meta[name="description"]').setAttribute("content", product.description.slice(0, 155));
    $("[data-breadcrumb]").insertAdjacentHTML(
      "beforeend",
      `<li><a href="shop.html?category=${product.category}">${esc(categoryName(product.category))}</a></li><li aria-current="page">${esc(product.name)}</li>`
    );
    $("[data-breadcrumb] li:nth-child(2)").remove();
    render(config);
    bindEvents();
    if (await isSaved(product.id).catch(() => false)) $("[data-wish-toggle]").setAttribute("aria-pressed", "true");
    renderRelated().catch(() => {});
  } catch (err) {
    root.innerHTML = stateBlock(
      err.status === 404
        ? { title: "We couldn’t find that product", text: "It may have sold out or the link may be old.", action: { label: "Shop all", href: "shop.html" } }
        : { iconName: "alert", title: "We couldn’t load this product", text: err.message, action: { label: "Try again", href: location.href } }
    );
  } finally {
    root.removeAttribute("aria-busy");
  }
}

load();
