import { initLayout } from "../layout.js";
import { api } from "../api.js";
import { getUser } from "../session.js";
import { $, setBusy, showFieldErrors, clearFieldErrors, showFormError, params } from "../ui.js";

initLayout();

const form = $("[data-contact]");
const message = form.elements.message;
const counter = $("[data-counter]");

// Pre-fill what we already know: the signed-in customer and an order number from "Contact us" links.
const user = getUser();
if (user) {
  form.elements.name.value = user.name || "";
  form.elements.email.value = user.email;
}
if (params().get("order")) form.elements.orderNumber.value = params().get("order").slice(0, 12);

message.addEventListener("input", () => (counter.textContent = `${message.value.length} / 2000`));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  showFormError($("[data-form-error]"), "");
  const body = Object.fromEntries(new FormData(form));
  if (!body.orderNumber) delete body.orderNumber;
  const button = $("button[type=submit]", form);
  setBusy(button, true, "Sending…");
  try {
    await api("/api/contact", { method: "POST", body });
    form.hidden = true;
    const sent = $("[data-sent]");
    $("[data-sent-email]").textContent = body.email;
    sent.hidden = false;
    sent.focus();
  } catch (err) {
    setBusy(button, false);
    if (!showFieldErrors(form, err.errors)) showFormError($("[data-form-error]"), err.message);
  }
});
