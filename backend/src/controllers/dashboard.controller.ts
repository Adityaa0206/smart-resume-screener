import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import { getUserId } from "../middleware/auth";

export async function getDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    const ownedCandidate = { screeningRun: { userId } };
    const [
      totalCandidates,
      shortlisted,
      review,
      rejected,
      scoreAggregate,
      recentCandidates
    ] = await Promise.all([
      prisma.candidate.count({ where: ownedCandidate }),

      prisma.screeningResult.count({
        where: { decision: "SHORTLIST", candidate: ownedCandidate }
      }),

      prisma.screeningResult.count({
        where: { decision: "REVIEW", candidate: ownedCandidate }
      }),

      prisma.screeningResult.count({
        where: { decision: "REJECT", candidate: ownedCandidate }
      }),

      prisma.screeningResult.aggregate({
        where: { candidate: ownedCandidate },
        _avg: {
          overallScore: true
        }
      }),

      prisma.candidate.findMany({
        where: ownedCandidate,
        orderBy: {
          createdAt: "desc"
        },
        take: 8,
        include: {
          resume: true,
          screeningResult: true,
          screeningRun: {
            include: {
              jobPosting: true
            }
          }
        }
      })
    ]);

    const recent = recentCandidates.map((candidate) => ({
      candidateId: candidate.id,
      name: candidate.name,
      email: candidate.email,
      fileName: candidate.resume?.fileName ?? null,
      jobTitle: candidate.screeningRun.jobPosting.title,
      score: candidate.screeningResult?.overallScore ?? null,
      decision: candidate.screeningResult?.decision ?? null,
      confidence: candidate.screeningResult?.confidence ?? null,
      createdAt: candidate.createdAt
    }));

    res.status(200).json({
      success: true,

      stats: {
        totalCandidates,
        shortlisted,
        review,
        rejected,
        averageScore: Number(
          (scoreAggregate._avg.overallScore ?? 0).toFixed(2)
        )
      },

      recentCandidates: recent
    });
  } catch (error) {
    next(error);
  }
}