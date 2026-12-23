import { createHmac, timingSafeEqual } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import { config } from "../config";

const COOKIE_NAME = "srs_session";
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

function readCookie(req: Request, name: string): string | null {
  const cookies = req.headers.cookie?.split(";") ?? [];
  const prefix = `${name}=`;
  const entry = cookies.map((item) => item.trim()).find((item) => item.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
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
  if (!payload || !suppliedSignature) return false;
  if (!safeEqual(signature(payload), suppliedSignature)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof decoded.exp === "number" && decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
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

  if (!isValidSession(readCookie(req, COOKIE_NAME))) {
    res.status(401).json({
      error: { message: "Please sign in to continue.", code: "UNAUTHORIZED" }
    });
    return;
  }

  next();
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: config.nodeEnv === "production",
    sameSite: config.nodeEnv === "production" ? "none" as const : "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000
  };
}

export { COOKIE_NAME };
