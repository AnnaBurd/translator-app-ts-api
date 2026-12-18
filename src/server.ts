import { PORT, DATABASE_URL } from "./config.js"; // First import should be from config.js to load environment variables

import mongoose from "mongoose";

import app from "./app.js";
import logger from "./utils/logger.js";

// The server starts listening right away (so the platform health check passes quickly after a cold start) while the database connects in parallel. Mongoose buffers queries until the connection is ready.

if (!DATABASE_URL) {
  logger.error("🫣  Specify DATABASE_URL in the environment");
  process.exit(1);
}

mongoose
  .connect(DATABASE_URL, { serverSelectionTimeoutMS: 20_000 })
  .then(() => logger.info("🚀 Established database connection"))
  .catch((err) => {
    logger.error(
      `🔥 Could not connect to the database (${(err as Error).message})`
    );
    process.exit(1);
  });

const port = Number(PORT) || 3000;

const server = app.listen(port, () => {
  logger.info(`🚀 Listening to requests on port ${port}`);
});

// Graceful shutdown on deploys / platform restarts
const shutdown = (signal: string) => {
  logger.info(`👋 ${signal} received, shutting down`);
  server.close(() => {
    mongoose.connection.close().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 10_000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
