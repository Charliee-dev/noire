/** Shared frame for the signed-in account pages. */
import { api } from "./api.js";
import { requireSignIn, getUser, updateUser, clearSession } from "./session.js";
import { $ } from "./ui.js";
import { esc } from "./format.js";

const LINKS = [
  ["account.html", "Overview"],
  ["orders.html", "Orders"],
  ["wishlist.html", "Wishlist"],
  ["address.html", "Addresses"],
];

/**
 * Renders the account heading and navigation, then returns the fresh user.
 * Returns null (and redirects) if the visitor is not signed in.
 */
export async function initAccount() {
  if (!requireSignIn()) return null;
  const page = location.pathname.split("/").pop();
  const cached = getUser();

  $("[data-account-head]").innerHTML = `
    <h1 class="h1">Account</h1>
    <p class="body-s muted" data-signed-in>${cached ? `Signed in as ${esc(cached.email)}` : ""}</p>`;
  $("[data-account-nav]").innerHTML = `
    <ul role="list">
      ${LINKS.map(([href, label]) => `<li><a href="${href}" ${href === page || (page === "order.html" && href === "orders.html") ? 'aria-current="page"' : ""}>${label}</a></li>`).join("")}
      <li><button type="button" data-sign-out>Sign out</button></li>
    </ul>`;
  $("[data-sign-out]").addEventListener("click", () => {
    clearSession();
    location.href = "index.html";
  });

  const user = await api("/api/auth/me");
  updateUser(user);
  $("[data-signed-in]").textContent = `Signed in as ${user.email}`;
  if (user.role === "admin") {
    $("[data-sign-out]").parentElement.insertAdjacentHTML("beforebegin", '<li><a href="admin/index.html">Admin</a></li>');
  }
  return user;
}
