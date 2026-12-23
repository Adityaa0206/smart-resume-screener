import { NextFunction, Request, Response } from "express";

type Bucket = { count: number; resetAt: number };
const authBuckets = new Map<string, Bucket>();
const screeningBuckets = new Map<string, Bucket>();

function createRateLimit(
  store: Map<string, Bucket>,
  limit: number,
  windowMs: number,
  message: string,
  code: string
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      store.set(key, bucket);
    }
    if (bucket.count >= limit) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      res.status(429).json({ error: { message, code } });
      return;
    }
    bucket.count += 1;
    if (store.size > 5000) {
      for (const [entryKey, entry] of store) {
        if (entry.resetAt <= now) store.delete(entryKey);
      }
    }
    next();
  };
}

export const authRateLimit = createRateLimit(
  authBuckets,
  10,
  15 * 60 * 1000,
  "Too many login or sign-up attempts. Try again in 15 minutes.",
  "AUTH_RATE_LIMITED"
);

export const screeningRateLimit = createRateLimit(
  screeningBuckets,
  3,
  60 * 1000,
  "Too many screening requests. Please wait a minute and try again.",
  "SCREENING_RATE_LIMITED"
);
