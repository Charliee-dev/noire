/**
 * The single HTTP client. It adds the session token, applies a timeout,
 * turns every failure into an ApiError with a message a customer can read,
 * and signals when a request is slow so the UI can explain a cold start.
 */
import { API_BASE, REQUEST_TIMEOUT_MS, SLOW_REQUEST_MS } from "./config.js";
import { getToken, clearSession } from "./session.js";

export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

let pendingSlow = 0;
const emit = (name) => document.dispatchEvent(new CustomEvent(name));

export async function api(path, { method = "GET", body, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  signal?.addEventListener("abort", () => controller.abort());

  let slow = false;
  const slowTimer = setTimeout(() => {
    slow = true;
    if (pendingSlow++ === 0) emit("api:slow");
  }, SLOW_REQUEST_MS);

  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError(0, "We couldn't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timeout);
    clearTimeout(slowTimer);
    if (slow && --pendingSlow === 0) emit("api:settled");
  }

  const data = await res.json().catch(() => ({}));
  if (res.ok) return data.data ?? data;

  if (res.status === 401 && token) {
    clearSession();
    emit("session:expired");
  }
  throw new ApiError(res.status, data.message || "Something went wrong. Please try again.", data.errors);
}
