import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import { config } from "../config";
import { getUserId } from "../middleware/auth";

export async function getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = getUserId(req);
    const dateKey = new Date().toISOString().slice(0, 10);
    const [usage, globalUsage] = await Promise.all([prisma.screeningUsage.findUnique({
      where: { userId_dateKey: { userId, dateKey } }
    }), prisma.appUsage.findUnique({ where: { dateKey } })]);
    const screeningsUsed = usage?.screeningCount ?? 0;
    const resumesUsed = usage?.resumeCount ?? 0;
    res.status(200).json({
      dateKey,
      screenings: { used: screeningsUsed, limit: config.maxScreeningsPerDay, remaining: Math.max(0, config.maxScreeningsPerDay - screeningsUsed) },
      resumes: { used: resumesUsed, limit: config.maxResumesPerDay, remaining: Math.max(0, config.maxResumesPerDay - resumesUsed) },
      shared: { screeningsRemaining: Math.max(0, config.maxGlobalScreeningsPerDay - (globalUsage?.screeningCount ?? 0)), resumesRemaining: Math.max(0, config.maxGlobalResumesPerDay - (globalUsage?.resumeCount ?? 0)), screeningLimit: config.maxGlobalScreeningsPerDay, resumeLimit: config.maxGlobalResumesPerDay }
    });
  } catch (error) { next(error); }
}
