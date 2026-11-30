/**
 * Reads and validates environment variables once at start-up, so a
 * misconfigured deploy fails loudly instead of at the first request.
 */
const REQUIRED = ["MONGO_URI", "JWT_SECRET", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"];

const DEFAULT_ORIGINS = [
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "https://charliee-dev.github.io",
  "https://noire-beta.vercel.app",
];

function loadEnv(source = process.env) {
  const missing = REQUIRED.filter((key) => !source[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if (source.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }

  const extraOrigins = (source.CLIENT_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Object.freeze({
    port: Number(source.PORT) || 5001,
    mongoUri: source.MONGO_URI,
    jwtSecret: source.JWT_SECRET,
    jwtExpiresIn: source.JWT_EXPIRES_IN || "7d",
    razorpayKeyId: source.RAZORPAY_KEY_ID,
    razorpayKeySecret: source.RAZORPAY_KEY_SECRET,
    allowedOrigins: [...new Set([...DEFAULT_ORIGINS, ...extraOrigins])],
  });
}

module.exports = { loadEnv };
