/**
 * The only place the API address is defined. Local development talks to
 * a backend on port 5001; every deployed copy of the site talks to Render.
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

export const API_BASE = LOCAL_HOSTS.has(location.hostname)
  ? `${location.protocol}//${location.hostname}:5001`
  : "https://noire-backend-6ikq.onrender.com";

/** How long a request may take before the "waking the server" notice appears. */
export const SLOW_REQUEST_MS = 3500;

/** Render's free tier can take ~30 s to start, so requests wait up to 60 s. */
export const REQUEST_TIMEOUT_MS = 60000;

export const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
