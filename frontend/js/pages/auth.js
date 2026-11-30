/** Sign-in and create-account forms (the page decides which via data-mode). */
import { initLayout } from "../layout.js";
import { api } from "../api.js";
import { saveSession, isSignedIn, safeNext } from "../session.js";
import { mergeGuestBag } from "../bag.js";
import { $, setBusy, showFieldErrors, clearFieldErrors, showFormError, params } from "../ui.js";

initLayout();

const form = $("[data-auth]");
const mode = form.dataset.mode; // "signin" | "signup"
const next = safeNext(params().get("next"));
const errorBox = $("[data-form-error]");

if (isSignedIn()) location.replace(next);

// Carry ?next= across the sign-in / sign-up switch.
const switchLink = $("[data-switch]");
if (params().get("next")) switchLink.href += `?next=${encodeURIComponent(next)}`;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  showFormError(errorBox, "");
  const data = Object.fromEntries(new FormData(form));
  const button = $("button[type=submit]", form);
  setBusy(button, true, mode === "signin" ? "Signing in…" : "Creating account…");

  try {
    const session = await api(mode === "signin" ? "/api/auth/login" : "/api/auth/signup", { method: "POST", body: data });
    saveSession(session);
    try {
      await mergeGuestBag();
    } catch {
      /* the guest bag stays on this device; nothing is lost */
    }
    location.replace(next);
  } catch (err) {
    setBusy(button, false);
    if (!showFieldErrors(form, err.errors)) showFormError(errorBox, err.message);
  }
});
