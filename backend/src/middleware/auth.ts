import { createHmac, timingSafeEqual } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import { config } from "../config";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

type SessionPayload = { userId: string; exp: number };

function signature(value: string): string {
  return createHmac("sha256", config.sessionSecret ?? "").update(value).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({
    userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readSession(token: string | null): SessionPayload | null {
  if (!token || !config.sessionSecret) return null;
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature || !safeEqual(signature(payload), suppliedSignature)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionPayload;
    if (typeof decoded.userId !== "string" || typeof decoded.exp !== "number" || decoded.exp <= Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function bearerToken(req: Request): string | null {
  const value = req.headers.authorization;
  return value?.startsWith("Bearer ") ? value.slice(7) : null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = readSession(bearerToken(req));
  if (!session) {
    res.status(401).json({ error: { message: "Please sign in to continue.", code: "UNAUTHORIZED" } });
    return;
  }
  (req as Request & { userId: string }).userId = session.userId;
  next();
}

export function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId;
}
