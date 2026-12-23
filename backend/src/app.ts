import express, { Express, Request, Response } from "express";
import cors from "cors";
import { healthRouter } from "./routes/health.route";
import { screeningRouter } from "./routes/screening.route";
import { candidateRouter } from "./routes/candidate.route";
import { errorHandler } from "./middleware/errorHandler";
import { dashboardRouter } from "./routes/dashboard.route";
import { authRouter } from "./routes/auth.route";
import { usageRouter } from "./routes/usage.route";
import { requireAuth } from "./middleware/auth";
import { config } from "./config";

export function createApp(): Express {
  const app = express();
  app.set("trust proxy", 1);
  const allowedOrigins = new Set([
    config.frontendUrl,
    "http://localhost:5173",
    "http://127.0.0.1:5173"
  ].filter(Boolean));

  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed by CORS."));
    },
    credentials: false
  }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/screen", requireAuth, screeningRouter);
  app.use("/api/candidates", requireAuth, candidateRouter);
  app.use("/api/dashboard", requireAuth, dashboardRouter);
  app.use("/api/usage", requireAuth, usageRouter);

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: {
        message: `Not found: ${req.method} ${req.path}`,
        code: "NOT_FOUND"
      }
    });
  });

  app.use(errorHandler);
  return app;
}
