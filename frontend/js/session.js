/**
 * The signed-in session: a token and a cached copy of the user.
 * Stored in localStorage so it survives tabs and reloads.
 */
const KEY = "noire.session";

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

export const getToken = () => read()?.token || null;
export const getUser = () => read()?.user || null;
export const isSignedIn = () => Boolean(getToken());

export function saveSession({ token, user }) {
  localStorage.setItem(KEY, JSON.stringify({ token, user }));
  document.dispatchEvent(new CustomEvent("session:change", { detail: { user } }));
}

export function updateUser(user) {
  const session = read();
  if (session) saveSession({ ...session, user });
}

export function clearSession() {
  localStorage.removeItem(KEY);
  document.dispatchEvent(new CustomEvent("session:change", { detail: { user: null } }));
}

/** Sends guests to sign in and back to this page afterwards. */
export function requireSignIn() {
  if (isSignedIn()) return true;
  const next = location.pathname.split("/").pop() + location.search;
  location.replace(`signin.html?next=${encodeURIComponent(next)}`);
  return false;
}

/** Only allows redirects to pages on this site (no open redirects). */
export function safeNext(value, fallback = "account.html") {
  return typeof value === "string" && /^(admin\/)?[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/i.test(value) ? value : fallback;
}
