/**
 * Site chrome shared by every page: announcement, header, footer, the
 * mobile menu, search, the bag drawer and the cold-start notice.
 * Each page module calls initLayout() once.
 */
import { icon } from "./icons.js";
import { esc, money } from "./format.js";
import { $, $$, openDialog, closeOnBackdrop, toast, revealOnScroll, watchImages, bump } from "./ui.js";
import { isSignedIn } from "./session.js";
import { getBag, getBagCount, setQuantity, removeLine } from "./bag.js";
import { getProducts, getStoreConfig, CATEGORIES } from "./catalogue.js";
import { toggleSaved, getWishlist } from "./wishlist.js";
import { productCard, bagLine } from "./components.js";

const NAV = [
  { href: "shop.html", label: "Shop all" },
  ...CATEGORIES.map((c) => ({ href: `shop.html?category=${c.slug}`, label: c.name })),
  { href: "about.html", label: "About" },
];

const FOOTER = [
  ["Shop", [["Shop all", "shop.html"], ...CATEGORIES.map((c) => [c.name, `shop.html?category=${c.slug}`])]],
  ["Help", [["FAQ", "faq.html"], ["Shipping & returns", "shipping.html"], ["Track an order", "orders.html"], ["Contact us", "contact.html"]]],
  ["Company", [["About NOIRE", "about.html"], ["Privacy policy", "privacy.html"], ["Terms of service", "terms.html"]]],
];

const desktopQuery = window.matchMedia("(min-width: 1024px)");

function currentHref() {
  const page = location.pathname.split("/").pop() || "index.html";
  return page + location.search;
}

function headerHtml() {
  const here = currentHref();
  const nav = NAV.map((n) => `<a href="${n.href}" ${n.href === here ? 'aria-current="page"' : ""}>${esc(n.label)}</a>`).join("");
  return `
    <div class="announcement" data-announcement>Free 14-day returns · Secure checkout</div>
    <header class="header">
      <div class="container header__inner">
        <div class="header__start">
          <nav class="header__nav" aria-label="Main">${nav}</nav>
          <div class="header__mobile">
            <button class="icon-btn" type="button" data-open="menu" aria-label="Open menu">${icon("menu")}</button>
            <button class="icon-btn" type="button" data-open="search" aria-label="Search">${icon("search")}</button>
          </div>
        </div>
        <a class="wordmark" href="index.html" aria-label="NOIRE home">NOIRE</a>
        <div class="header__end">
          <button class="icon-btn desktop-only" type="button" data-open="search" aria-label="Search">${icon("search")}</button>
          <a class="icon-btn desktop-only" href="${isSignedIn() ? "account.html" : "signin.html"}" aria-label="Account">${icon("user")}</a>
          <a class="icon-btn" href="wishlist.html" aria-label="Wishlist">${icon("heart")}</a>
          <a class="icon-btn" href="bag.html" data-open-bag aria-label="Bag">${icon("bag")}<span class="bag-count" data-bag-count hidden></span></a>
        </div>
      </div>
    </header>`;
}

function footerHtml() {
  const cols = FOOTER.map(([title, links]) => `
    <div>
      <h2 class="label">${title}</h2>
      <ul role="list">${links.map(([label, href]) => `<li><a href="${href}">${esc(label)}</a></li>`).join("")}</ul>
    </div>`).join("");
  return `
    <footer class="footer">
      <div class="container footer__inner">
        <div class="footer__top">
          <div class="footer__brand">
            <a class="wordmark" href="index.html">NOIRE</a>
            <p>Considered menswear in natural fibres, cut to be worn for years rather than a season.</p>
          </div>
          ${cols}
        </div>
        <div class="footer__bottom">
          <p>© ${new Date().getFullYear()} NOIRE. A portfolio project by Chiranjeev Deka.</p>
          <p>Prices in INR, inclusive of GST · Payments by Razorpay (test mode)</p>
        </div>
      </div>
    </footer>`;
}

function dialogsHtml() {
  return `
    <dialog class="dialog dialog--drawer dialog--drawer-left" id="menu-dialog" aria-label="Menu">
      <div class="dialog__head">
        <button class="icon-btn" type="button" data-close aria-label="Close menu">${icon("close")}</button>
        <a class="wordmark" href="index.html">NOIRE</a>
        <span style="width:44px"></span>
      </div>
      <div class="dialog__body">
        <nav class="menu-nav" aria-label="Main">${NAV.map((n) => `<a href="${n.href}">${esc(n.label)}${icon("chevron-right")}</a>`).join("")}</nav>
        <div class="menu-secondary">
          <a href="${isSignedIn() ? "account.html" : "signin.html"}">${icon("user")}Account</a>
          <a href="wishlist.html">${icon("heart")}Wishlist</a>
          <a href="contact.html">${icon("mail")}Contact us</a>
        </div>
      </div>
    </dialog>

    <dialog class="dialog dialog--top" id="search-dialog" aria-label="Search">
      <div class="container">
        <form class="search-bar" role="search" data-search-form>
          ${icon("search")}
          <label class="sr-only" for="search-input">Search products</label>
          <input id="search-input" name="q" type="search" placeholder="Search" autocomplete="off" enterkeyhint="search">
          <button class="icon-btn" type="button" data-close aria-label="Close search">${icon("close")}</button>
        </form>
        <div class="search-body">
          <div class="search-suggestions">
            <h2 class="label muted">Popular searches</h2>
            <ul role="list">${["Linen", "Camp collar", "Trousers", "Blazer"].map((s) => `<li><button type="button" data-suggest="${s}">${s}</button></li>`).join("")}</ul>
          </div>
          <div class="search-results" aria-live="polite" data-search-results></div>
        </div>
      </div>
    </dialog>

    <dialog class="dialog dialog--drawer" id="bag-dialog" aria-labelledby="bag-dialog-title">
      <div class="dialog__head">
        <h2 class="h3" id="bag-dialog-title">Your bag</h2>
        <button class="icon-btn" type="button" data-close aria-label="Close bag">${icon("close")}</button>
      </div>
      <div data-bag-note></div>
      <div class="dialog__body"><ul role="list" data-bag-lines></ul></div>
      <div class="dialog__foot" data-bag-foot></div>
    </dialog>

    <div class="wake-banner notice" data-wake-banner hidden role="status">
      Waking the server. The first visit can take up to 30 seconds; after that, pages load instantly.
    </div>`;
}

/* ---------- Bag count and drawer ---------- */
function renderCount(count) {
  for (const el of $$("[data-bag-count]")) {
    if (el.textContent !== "" && Number(el.textContent) !== count) bump(el);
    el.textContent = count;
    el.hidden = !count;
  }
  const bagLink = $("[data-open-bag]");
  bagLink?.setAttribute("aria-label", count ? `Bag, ${count} item${count === 1 ? "" : "s"}` : "Bag");
}

function renderDrawer(bag, note) {
  const dialog = $("#bag-dialog");
  $("#bag-dialog-title").textContent = bag.itemCount ? `Your bag (${bag.itemCount})` : "Your bag";
  $("[data-bag-note]", dialog).innerHTML = note ? `<p class="notice">${icon("check", "icon icon--sm")}${esc(note)}</p>` : "";
  const lines = $("[data-bag-lines]", dialog);
  const foot = $("[data-bag-foot]", dialog);

  if (!bag.lines.length) {
    lines.innerHTML = `<li class="state"><p>Your bag is empty.</p><a class="btn btn--primary" href="shop.html">Shop all</a></li>`;
    foot.hidden = true;
    return;
  }
  lines.innerHTML = bag.lines.map((l) => bagLine(l, { compact: true })).join("");
  foot.hidden = false;
  const shippingNote = bag.shipping === 0
    ? "Free shipping applied. Taxes included."
    : `Add ${money(bag.freeShippingThreshold - bag.subtotal)} more for free shipping. Taxes included.`;
  foot.innerHTML = `
    <div class="summary__row summary__row--total" style="border:0;padding:0"><span>Subtotal</span><span class="price">${money(bag.subtotal)}</span></div>
    <p class="caption muted">${shippingNote}</p>
    <a class="btn btn--primary btn--block" href="checkout.html" ${bag.hasIssues ? 'aria-disabled="true" data-blocked' : ""}>Checkout</a>
    <a class="btn btn--secondary btn--block" href="bag.html">View bag</a>`;
}

/** Opens the drawer on desktop; on small screens the full bag page is used instead. */
export async function showBag({ note } = {}) {
  if (!desktopQuery.matches) {
    if (note) toast(note, { action: { label: "View bag", href: "bag.html" } });
    return;
  }
  const dialog = $("#bag-dialog");
  try {
    renderDrawer(await getBag(), note);
    openDialog(dialog);
  } catch (err) {
    toast(err.message, { tone: "error" });
  }
}

function bindLineControls(container, onChange) {
  container.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-qty], [data-remove]");
    if (!button) return;
    const line = button.closest("[data-line]");
    const id = line.dataset.line;
    button.disabled = true;
    try {
      let bag;
      if (button.hasAttribute("data-remove")) bag = await removeLine(id);
      else bag = await setQuantity(id, Number(line.querySelector("output").textContent) + Number(button.dataset.qty));
      onChange(bag);
    } catch (err) {
      toast(err.message, { tone: "error" });
      button.disabled = false;
    }
  });
}
export { bindLineControls };

/* ---------- Search ---------- */
function setupSearch() {
  const dialog = $("#search-dialog");
  const form = $("[data-search-form]", dialog);
  const input = $("#search-input", dialog);
  const results = $("[data-search-results]", dialog);
  let timer;

  const run = async (q) => {
    if (q.length < 2) {
      results.innerHTML = "";
      return;
    }
    try {
      const products = await getProducts({ q });
      results.innerHTML = products.length
        ? `<h2 class="label muted">${products.length} product${products.length === 1 ? "" : "s"} for “${esc(q)}”</h2>
           <div class="product-grid">${products.slice(0, 4).map((p) => productCard(p, { showNew: false })).join("")}</div>`
        : `<p class="muted">No products match “${esc(q)}”. Try “linen” or “shirt”.</p>`;
    } catch (err) {
      results.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    }
  };

  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(input.value.trim()), 250);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const q = input.value.trim();
    if (q) location.href = `shop.html?q=${encodeURIComponent(q)}`;
  });
  dialog.addEventListener("click", (event) => {
    const suggestion = event.target.closest("[data-suggest]");
    if (suggestion) {
      input.value = suggestion.dataset.suggest;
      run(input.value);
      input.focus();
    }
  });
}

/* ---------- Wishlist hearts on product cards ---------- */
async function syncHearts(root = document) {
  const buttons = $$("[data-wish]", root);
  if (!buttons.length || !isSignedIn()) return;
  try {
    const saved = new Set((await getWishlist()).map((p) => p.id));
    for (const b of buttons) b.setAttribute("aria-pressed", String(saved.has(b.dataset.wish)));
  } catch {
    /* hearts simply stay unfilled */
  }
}
export { syncHearts };

function setupHearts() {
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-wish]");
    if (!button) return;
    event.preventDefault();
    if (!isSignedIn()) {
      toast("Sign in to save pieces to your wishlist.", { action: { label: "Sign in", href: `signin.html?next=${encodeURIComponent(currentHref())}` } });
      return;
    }
    button.disabled = true;
    try {
      const saved = await toggleSaved(button.dataset.wish);
      $$(`[data-wish="${button.dataset.wish}"]`).forEach((b) => b.setAttribute("aria-pressed", String(saved)));
      document.dispatchEvent(new CustomEvent("wishlist:change", { detail: { productId: button.dataset.wish, saved } }));
      toast(saved ? "Saved to your wishlist" : "Removed from your wishlist", saved ? { action: { label: "View", href: "wishlist.html" } } : {});
    } catch (err) {
      toast(err.message, { tone: "error" });
    } finally {
      button.disabled = false;
    }
  });
}

/* ---------- Init ---------- */
export function initLayout() {
  watchImages();
  const header = $("#site-header");
  const footer = $("#site-footer");
  if (header) header.innerHTML = headerHtml();
  if (footer) footer.innerHTML = footerHtml();
  document.body.insertAdjacentHTML("beforeend", dialogsHtml());

  for (const dialog of $$(".dialog")) {
    closeOnBackdrop(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target.closest("[data-close]")) dialog.close();
    });
  }
  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open]");
    if (opener) {
      openDialog($(`#${opener.dataset.open}-dialog`));
      if (opener.dataset.open === "search") $("#search-input").focus();
    }
    const bagLink = event.target.closest("[data-open-bag]");
    if (bagLink && desktopQuery.matches) {
      event.preventDefault();
      showBag();
    }
    const blocked = event.target.closest("[data-blocked]");
    if (blocked) {
      event.preventDefault();
      toast("Please resolve the highlighted items in your bag first.", { tone: "error" });
    }
  });

  setupSearch();
  setupHearts();
  bindLineControls($("[data-bag-lines]"), (bag) => renderDrawer(bag));

  // Cold-start notice: appears only while a request is genuinely slow.
  const banner = $("[data-wake-banner]");
  document.addEventListener("api:slow", () => (banner.hidden = false));
  document.addEventListener("api:settled", () => (banner.hidden = true));
  document.addEventListener("session:expired", () =>
    toast("Your session has expired. Please sign in again.", { tone: "error", action: { label: "Sign in", href: "signin.html" } })
  );

  document.addEventListener("bag:change", (event) => renderCount(event.detail.itemCount));
  getBagCount().then(renderCount).catch(() => {});
  getStoreConfig()
    .then((c) => ($("[data-announcement]").textContent = `Free shipping on orders over ${money(c.freeShippingThreshold)} · Free 14-day returns`))
    .catch(() => {});

  revealOnScroll();
}
