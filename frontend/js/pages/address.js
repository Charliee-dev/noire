import { initLayout } from "../layout.js";
import { initAccount } from "../account.js";
import { api } from "../api.js";
import { updateUser } from "../session.js";
import { $, setBusy, showFieldErrors, clearFieldErrors, showFormError, toast } from "../ui.js";
import { INDIAN_STATES } from "../india.js";
import { esc } from "../format.js";
import { stateBlock } from "../components.js";

initLayout();

const main = $("[data-account-main]");

const input = (name, label, value = "", extra = "") => `
  <div class="field">
    <label class="field__label" for="a-${name}">${label}</label>
    <input class="field__input" id="a-${name}" name="address.${name}" value="${esc(value)}" ${extra}>
  </div>`;

(async () => {
  const user = await initAccount();
  if (!user) return;
  const a = user.address || {};
  main.innerHTML = `
    <div style="display:grid;gap:var(--space-2)"><h2 class="h2">Delivery address</h2><p class="body-s muted">Used to fill in checkout. You can still change it for a single order.</p></div>
    <form novalidate data-address style="display:grid;gap:var(--space-5);max-width:664px">
      <div class="form-error" tabindex="-1" hidden data-form-error></div>
      <div class="field-row field-row--stack">${input("name", "Full name", a.name || user.name, 'autocomplete="name"')}${input("phone", "Phone", a.phone, 'type="tel" inputmode="tel" autocomplete="tel"')}</div>
      ${input("line1", "Address", a.line1, 'autocomplete="address-line1"')}
      ${input("line2", "Apartment, floor (optional)", a.line2, 'autocomplete="address-line2"')}
      <div class="field-row field-row--stack" style="--cols:3">
        ${input("city", "City", a.city, 'autocomplete="address-level2"')}
        <div class="field"><label class="field__label" for="a-state">State</label>
          <select class="field__input" id="a-state" name="address.state" autocomplete="address-level1"><option value="">Select</option>${INDIAN_STATES.map((s) => `<option ${s === a.state ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        ${input("postalCode", "PIN code", a.postalCode, 'inputmode="numeric" maxlength="6" autocomplete="postal-code"')}
      </div>
      <div style="display:flex;gap:var(--space-4);flex-wrap:wrap"><button class="btn btn--primary" type="submit">Save address</button><a class="btn btn--secondary" href="account.html">Cancel</a></div>
    </form>`;

  const form = $("[data-address]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    const data = new FormData(form);
    const address = Object.fromEntries(["name", "phone", "line1", "line2", "city", "state", "postalCode"].map((k) => [k, data.get(`address.${k}`).trim() || undefined]));
    const button = $("button[type=submit]", form);
    setBusy(button, true, "Saving…");
    try {
      updateUser(await api("/api/auth/me/address", { method: "PUT", body: { address } }));
      toast("Address saved");
      location.href = "account.html";
    } catch (err) {
      setBusy(button, false);
      if (!showFieldErrors(form, err.errors)) showFormError($("[data-form-error]"), err.message);
    }
  });
})()
  .catch((err) => (main.innerHTML = stateBlock({ iconName: "alert", title: "We couldn’t load your address", text: err.message, action: { label: "Try again", href: "address.html" } })))
  .finally(() => main.removeAttribute("aria-busy"));
