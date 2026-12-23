import { Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { config } from "../config";
import { createSessionToken, isValidSession } from "../middleware/auth";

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

  res.status(200).json({ success: true, token: createSessionToken() });
}

export function session(req: Request, res: Response): void {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;

  if (config.nodeEnv !== "production" || isValidSession(token)) {
    res.status(200).json({ authenticated: true });
    return;
  }

  res.status(401).json({ authenticated: false });
}

export function logout(_req: Request, res: Response): void {
  res.status(200).json({ success: true });
}
