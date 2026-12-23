import { Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { config } from "../config";
import { COOKIE_NAME, createSessionToken, isValidSession, sessionCookieOptions } from "../middleware/auth";

function matchesPassword(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function login(req: Request, res: Response): void {
  if (!config.appAccessPassword || !config.sessionSecret) {
    res.status(503).json({ error: { message: "Application access is not configured.", code: "AUTH_NOT_CONFIGURED" } });
    return;
  }

  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!matchesPassword(password, config.appAccessPassword)) {
    res.status(401).json({ error: { message: "Incorrect access password.", code: "INVALID_CREDENTIALS" } });
    return;
  }

  res.cookie(COOKIE_NAME, createSessionToken(), sessionCookieOptions());
  res.status(200).json({ success: true });
}

export function session(req: Request, res: Response): void {
  const token = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);

  if (config.nodeEnv !== "production" || isValidSession(token ? decodeURIComponent(token) : null)) {
    res.status(200).json({ authenticated: true });
    return;
  }

  res.status(401).json({ authenticated: false });
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(COOKIE_NAME, sessionCookieOptions());
  res.status(200).json({ success: true });
}
