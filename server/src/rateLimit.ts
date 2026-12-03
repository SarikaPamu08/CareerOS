import type { NextFunction, Request, Response } from "express";
import { stripControlChars } from "../services/skillStatus.js";
import { AppError } from "./http.js";

export interface RateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  buildMessage: (retryAfterSeconds: number) => string;
}

/**
 * Reusable in-memory per-session sliding-window rate limiter middleware.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const sessionId = getSessionIdFromRequest(req);
    const now = Date.now();
    const recent = (buckets.get(sessionId) ?? []).filter(
      (ts) => now - ts < options.windowMs
    );

    if (recent.length >= options.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((options.windowMs - (now - recent[0])) / 1000)
      );
      buckets.set(sessionId, recent);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      next(new AppError(429, options.buildMessage(retryAfterSeconds)));
      return;
    }

    recent.push(now);
    buckets.set(sessionId, recent);
    next();
  };
}

export function getSessionIdFromRequest(req: Request): string {
  const raw = req.header("x-session-id");
  if (raw && raw.trim().length > 0) {
    return stripControlChars(raw).trim().slice(0, 80);
  }
  return req.ip || "demo-session";
}
