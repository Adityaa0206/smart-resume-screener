import { createHmac, timingSafeEqual } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import { config } from "../config";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function signature(value: string): string {
  return createHmac("sha256", config.sessionSecret ?? "")
    .update(value)
    .digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS })
  ).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function isValidSession(token: string | null): boolean {
  if (!token || !config.sessionSecret) return false;
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature || !safeEqual(signature(payload), suppliedSignature)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof decoded.exp === "number" && decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function bearerToken(req: Request): string | null {
  const value = req.headers.authorization;
  return value?.startsWith("Bearer ") ? value.slice(7) : null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (config.nodeEnv !== "production") {
    next();
    return;
  }

  if (!config.appAccessPassword || !config.sessionSecret) {
    res.status(503).json({
      error: { message: "Application access is not configured.", code: "AUTH_NOT_CONFIGURED" }
    });
    return;
  }

  if (!isValidSession(bearerToken(req))) {
    res.status(401).json({
      error: { message: "Please sign in to continue.", code: "UNAUTHORIZED" }
    });
    return;
  }

  next();
}
