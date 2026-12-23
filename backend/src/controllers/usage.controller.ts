import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import { config } from "../config";
import { getUserId } from "../middleware/auth";

export async function getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = getUserId(req);
    const dateKey = new Date().toISOString().slice(0, 10);
    const usage = await prisma.screeningUsage.findUnique({
      where: { userId_dateKey: { userId, dateKey } }
    });
    const screeningsUsed = usage?.screeningCount ?? 0;
    const resumesUsed = usage?.resumeCount ?? 0;
    res.status(200).json({
      dateKey,
      screenings: { used: screeningsUsed, limit: config.maxScreeningsPerDay, remaining: Math.max(0, config.maxScreeningsPerDay - screeningsUsed) },
      resumes: { used: resumesUsed, limit: config.maxResumesPerDay, remaining: Math.max(0, config.maxResumesPerDay - resumesUsed) }
    });
  } catch (error) { next(error); }
}
