import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import { config } from "../config";
import { createSessionToken, readSession } from "../middleware/auth";

const scrypt = promisify(scryptCallback);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, "hex");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!config.sessionSecret || config.sessionSecret.length < 32) { res.status(503).json({ error: { message: "Authentication is not configured. Please contact the administrator.", code: "AUTH_NOT_CONFIGURED" } }); return; }
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!name || name.length > 80 || !EMAIL_PATTERN.test(email) || email.length > 254 || password.length < 10 || password.length > 128) {
      res.status(400).json({ error: { message: "Enter a name, valid email, and password of 10–128 characters.", code: "INVALID_REGISTRATION" } });
      return;
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: { message: "An account with this email already exists.", code: "EMAIL_EXISTS" } });
      return;
    }
    const user = await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
    res.status(201).json({ success: true, token: createSessionToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      res.status(409).json({ error: { message: "An account with this email already exists.", code: "EMAIL_EXISTS" } });
      return;
    }
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!config.sessionSecret || config.sessionSecret.length < 32) { res.status(503).json({ error: { message: "Authentication is not configured. Please contact the administrator.", code: "AUTH_NOT_CONFIGURED" } }); return; }
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      res.status(401).json({ error: { message: "Invalid email or password.", code: "INVALID_CREDENTIALS" } });
      return;
    }
    res.status(200).json({ success: true, token: createSessionToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) { next(error); }
}

export async function session(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
  const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : null;
  const current = readSession(token);
  if (!current) {
    res.status(401).json({ authenticated: false });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: current.userId }, select: { id: true, name: true, email: true } });
  if (!user) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.status(200).json({ authenticated: true, user });
  } catch (error) { next(error); }
}

export function logout(_req: Request, res: Response): void {
  res.status(200).json({ success: true });
}
