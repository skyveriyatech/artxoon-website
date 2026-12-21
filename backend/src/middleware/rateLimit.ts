import type { Request, Response, NextFunction } from "express";
import { Errors } from "../lib/errors.js";

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Simple sliding-window in-memory rate limiter (Section 5.1):
 * - 600 requests/min per user on authenticated endpoints
 * - 30 requests/min per IP on public endpoints
 */
export function createRateLimiter(maxRequests: number, windowMs = 60_000) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.auth?.userId ?? req.ip ?? "unknown";
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(maxRequests - 1));
      next();
      return;
    }

    existing.count += 1;
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, maxRequests - existing.count)));

    if (existing.count > maxRequests) {
      next(Errors.rateLimited("Rate limit exceeded. Please try again shortly."));
      return;
    }

    next();
  };
}
