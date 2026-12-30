import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { ZodError } from "zod";
import { env } from "./config/env.js";
import { ApiError } from "./lib/errors.js";
import { createRateLimiter } from "./middleware/rateLimit.js";
import { openApiRouter } from "./routes/openapi.js";
import { authRouter, meRouter } from "./routes/auth.js";
import { orgRouter } from "./routes/org.js";
import { artworksRouter } from "./routes/artworks.js";
import { filesRouter, documentsRouter } from "./routes/files.js";
import { certificatesRouter } from "./routes/certificates.js";
import { agreementsRouter } from "./routes/agreements.js";
import { contactsRouter } from "./routes/contacts.js";
import { enquiriesRouter } from "./routes/enquiries.js";
import { eventsRouter } from "./routes/events.js";
import { salesRouter } from "./routes/sales.js";
import { shareLinksRouter } from "./routes/shareLinks.js";
import { importsRouter } from "./routes/imports.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { billingRouter } from "./routes/billing.js";
import { publicRouter } from "./routes/public.js";

const app = express();
app.set("trust proxy", 1);

// Security headers & CORS (Section 6.3)
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
    credentials: true,
  })
);
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      (req as Request).rawBody = buf;
    },
  })
);
app.use(cookieParser());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "artxoon-backend", env: env.NODE_ENV });
});

// Mount /api/v1 router
const v1 = express.Router();

// Global IP rate limit on /api/v1 (authenticated per-user limit & idempotency run inside requireAuth)
v1.use(createRateLimiter(600, 60_000));

v1.use("/", openApiRouter);
v1.use("/auth", authRouter);
v1.use("/me", meRouter);
v1.use("/org", orgRouter);
v1.use("/artworks", artworksRouter);
v1.use("/files", filesRouter);
v1.use("/documents", documentsRouter);
v1.use("/", certificatesRouter);
v1.use("/agreements", agreementsRouter);
v1.use("/contacts", contactsRouter);
v1.use("/enquiries", enquiriesRouter);
v1.use("/events", eventsRouter);
v1.use("/sales-documents", salesRouter);
v1.use("/share-links", shareLinksRouter);
v1.use("/imports", importsRouter);
v1.use("/", dashboardRouter);
v1.use("/", billingRouter);
v1.use("/p", publicRouter);

app.use("/api/v1", v1);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "Route not found" },
  });
});

// Standard error envelope (Section 5.1)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ApiError) {
    res.status(err.status).json(err.toJSON());
    return;
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      fields[issue.path.join(".") || "body"] = issue.message;
    }
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        fields,
      },
    });
    return;
  }
  console.error("[unhandled error]", err);
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Internal server error" },
  });
});

app.listen(env.PORT, () => {
  console.log(`ArtXoon backend listening on http://localhost:${env.PORT}/api/v1`);
});
