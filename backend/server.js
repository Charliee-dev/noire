require("dotenv").config();

const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const { loadEnv } = require("./config/env");
const { createApp } = require("./app");

async function start() {
  const env = loadEnv();
  const razorpay = new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });

  await mongoose.connect(env.mongoUri);
  console.log("MongoDB connected");

  const app = createApp({ env, razorpay });
  const server = app.listen(env.port, () => console.log(`NOIRE API listening on port ${env.port}`));

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  console.error("Failed to start:", err.message);
  process.exit(1);
});
