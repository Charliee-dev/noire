/** Small UI helpers shared by every page. */
import { icon } from "./icons.js";
import { esc } from "./format.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* ---------- Toasts (announced politely to screen readers) ---------- */
let toastRegion;
export function toast(message, { tone = "success", action } = {}) {
  if (!toastRegion) {
    toastRegion = document.createElement("div");
    toastRegion.className = "toasts";
    toastRegion.setAttribute("role", "status");
    toastRegion.setAttribute("aria-live", "polite");
    document.body.append(toastRegion);
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `${icon(tone === "error" ? "alert" : "check")}<span>${esc(message)}</span>${
    action ? `<a class="link" href="${esc(action.href)}">${esc(action.label)}</a>` : ""
  }`;
  toastRegion.append(el);
  // Errors stay until the next action; confirmations clear themselves.
  setTimeout(() => dismiss(el), tone === "error" ? 8000 : 4000);
}

/** Lets a toast play its exit transition before it is removed. */
function dismiss(el) {
  el.classList.add("is-leaving");
  const done = () => el.remove();
  el.addEventListener("transitionend", done, { once: true });
  setTimeout(done, 400); // also removes it when transitions are off
}

/* ---------- Dialogs ---------- */
export function openDialog(dialog, { returnFocus = document.activeElement } = {}) {
  if (dialog.open) return;
  dialog.showModal();
  document.documentElement.style.overflow = "hidden";
  dialog.addEventListener(
    "close",
    () => {
      document.documentElement.style.overflow = "";
      returnFocus?.focus?.();
    },
    { once: true }
  );
}

/** Closes a dialog when its backdrop is clicked (clicks land on the <dialog> itself). */
export function closeOnBackdrop(dialog) {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/* ---------- Buttons and forms ---------- */
export function setBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    if (busyLabel) button.textContent = busyLabel;
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
  } else {
    if (button.dataset.label) button.textContent = button.dataset.label;
    button.removeAttribute("aria-busy");
    button.disabled = false;
  }
}

/**
 * Shows field-level errors from the API (`{ "address.city": "City is required." }`)
 * next to the matching inputs, and focuses the first invalid one.
 */
export function showFieldErrors(form, errors = {}) {
  clearFieldErrors(form);
  let first;
  for (const [name, message] of Object.entries(errors)) {
    const input = form.elements.namedItem(name);
    const field = input?.closest?.(".field");
    if (!field) continue;
    field.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
    let help = field.querySelector(".field__help");
    if (!help) {
      help = document.createElement("p");
      help.className = "field__help";
      help.id = `${input.id}-help`;
      field.append(help);
      input.setAttribute("aria-describedby", help.id);
    }
    if (help.dataset.default === undefined) help.dataset.default = help.textContent;
    help.textContent = message;
    first ??= input;
  }
  first?.focus();
  return Boolean(first);
}

export function clearFieldErrors(form) {
  for (const field of form.querySelectorAll(".field.is-invalid")) {
    field.classList.remove("is-invalid");
    const input = field.querySelector("[aria-invalid]");
    input?.removeAttribute("aria-invalid");
    const help = field.querySelector(".field__help");
    if (help && help.dataset.default !== undefined) help.textContent = help.dataset.default;
  }
}

export function showFormError(container, message) {
  container.hidden = !message;
  container.innerHTML = message ? `${icon("alert")}<p>${esc(message)}</p>` : "";
  if (message) container.focus?.();
}

/* ---------- Reveal on scroll ---------- */
export function revealOnScroll(root = document) {
  const items = $$(".reveal", root);
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -10% 0px" }
  );
  items.forEach((el) => observer.observe(el));
}

export const params = () => new URLSearchParams(location.search);

/* ---------- Image fade-in ----------
 * motion.css hides product and editorial images until they have loaded, then
 * fades them in. The marking happens here, so pages without JS never hide anything. */
const markLoaded = (event) => {
  if (event.target instanceof HTMLImageElement) event.target.classList.add("is-loaded");
};
export function watchImages() {
  document.addEventListener("load", markLoaded, true);
  document.addEventListener("error", markLoaded, true); // a broken image still shows its alt text
  for (const img of document.images) if (img.complete) img.classList.add("is-loaded");
}

/** Replays the small bounce on an element, e.g. the bag count after an add. */
export function bump(el) {
  if (!el) return;
  el.classList.remove("is-bumped");
  void el.offsetWidth; // restart the animation
  el.classList.add("is-bumped");
}
