import express, { Request, Response, json } from "express";
import mongoose from "mongoose";

import cookieParser from "cookie-parser";
import cors from "cors";

import swaggerUi from "swagger-ui-express";

import { CLIENT_URLS, NODE_ENV } from "./config.js";
import {
  AppError,
  AppErrorName,
  errorHandler,
} from "./middlewares/errorHandler.js";
import httpLogger from "./utils/http-logger.js";
import logger from "./utils/logger.js";

import userRoutes from "./routes/users.js";
import refreshAccessRoute from "./routes/refresh.js";
import docRoutes from "./routes/docs.js";
import adminRoutes from "./routes/admin.js";
import { swaggerSpec } from "./docs/docs.js";
import { usageRollover } from "./services/settings/usage-rollover.js";

const app = express();

// Behind the hosting platform's proxy (Render / Dokploy): trust X-Forwarded-* from the first hop
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Health check for the platform and the frontend's cold-start warm-up. Registered before the logger to keep logs quiet.
app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "connecting",
  });
});

// Log incoming http requests
app.use(httpLogger);

// CORS: only the frontend origins listed in CLIENT_URLS may call the api with credentials (refresh cookie)
const allowedOrigins = new Set(CLIENT_URLS);
if (NODE_ENV === "development") {
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://127.0.0.1:5173");
}
if (allowedOrigins.size === 0)
  logger.warn("⚠️  CLIENT_URLS is empty - browsers will not be able to call the api");

app.use(
  cors({
    credentials: true,
    origin: (origin, callback) =>
      // Requests without Origin (curl, server-to-server, same-origin) are not subject to CORS
      callback(null, !origin || allowedOrigins.has(origin)),
  })
);

// Parse and save request body into req.body
app.use(json({ limit: "10kb" }));

// Parse and save request cookies into req.cookies
app.use(cookieParser());

// Reset monthly usage counters on the first request of a new month
app.use("/api", usageRollover);

// API Routes
app.use("/api/users", userRoutes);
app.use("/api/refresh", refreshAccessRoute);
app.use("/api/docs", docRoutes);
app.use("/api/admin", adminRoutes);

// Serve api documentation
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.all("*", (req: Request, _: Response, next) => {
  next(
    new AppError(
      AppErrorName.ResourceNotFoundError,
      `Can't find resource at: ${req.url}`
    )
  );
});

app.use(errorHandler);

export default app;
