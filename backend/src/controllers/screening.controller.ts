import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import { extractText } from "../services/pdfExtraction.service";
import { extractResume } from "../services/resumeExtraction.service";
import { extractJobDescription } from "../services/jdExtraction.service";
import { matchRequirements } from "../services/semanticMatching.service";
import { calculateScore } from "../services/scoring.service";
import { rankCandidates } from "../utils/ranking";
import { getUserId } from "../middleware/auth";
import { config } from "../config";

export async function screenCandidates(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  let reservedUserId: string | null = null;
  let reservationDateKey: string | null = null;
  let reservedResumeCount = 0;
  let globalQuotaReserved = false;
  let userQuotaReserved = false;

  try {
    const { jobDescription } = req.body as {
      jobDescription?: string;
    };

    if (!jobDescription?.trim()) {
      res.status(400).json({
        error: {
          message: "Job description is required.",
          code: "MISSING_JOB_DESCRIPTION"
        }
      });
      return;
    }

    const files = (req.files ?? []) as Express.Multer.File[];

    if (files.length === 0) {
      res.status(400).json({
        error: {
          message: "At least one resume is required.",
          code: "MISSING_RESUMES"
        }
      });
      return;
    }

    const invalidPdf = files.find((file) =>
      !file.buffer.subarray(0, 1024).toString("latin1").includes("%PDF-")
    );
    if (invalidPdf) {
      res.status(400).json({
        error: {
          message: `${invalidPdf.originalname} is not a valid PDF file.`,
          code: "INVALID_PDF"
        }
      });
      return;
    }

    const userId = getUserId(req);
    reservedUserId = userId;
    const dateKey = new Date().toISOString().slice(0, 10);
    reservationDateKey = dateKey;
    reservedResumeCount = files.length;

    await prisma.appUsage.upsert({
      where: { dateKey },
      update: {},
      create: { dateKey }
    });
    const globalReservation = await prisma.appUsage.updateMany({
      where: {
        dateKey,
        screeningCount: { lt: config.maxGlobalScreeningsPerDay },
        resumeCount: { lte: config.maxGlobalResumesPerDay - files.length }
      },
      data: { screeningCount: { increment: 1 }, resumeCount: { increment: files.length } }
    });
    if (globalReservation.count === 0) {
      res.status(429).json({ error: { message: "The shared daily demo allowance has been reached. Please try again after the daily reset.", code: "GLOBAL_DAILY_QUOTA_EXCEEDED" } });
      return;
    }
    globalQuotaReserved = true;

    await prisma.screeningUsage.upsert({
      where: { userId_dateKey: { userId, dateKey } },
      update: {},
      create: { userId, dateKey }
    });
    const userReservation = await prisma.screeningUsage.updateMany({
      where: {
        userId,
        dateKey,
        screeningCount: { lt: config.maxScreeningsPerDay },
        resumeCount: { lte: config.maxResumesPerDay - files.length }
      },
      data: { screeningCount: { increment: 1 }, resumeCount: { increment: files.length } }
    });
    if (userReservation.count === 0) {
      await prisma.appUsage.update({
        where: { dateKey },
        data: { screeningCount: { decrement: 1 }, resumeCount: { decrement: files.length } }
      });
      globalQuotaReserved = false;
      const usage = await prisma.screeningUsage.findUnique({ where: { userId_dateKey: { userId, dateKey } } });
      res.status(429).json({ error: { message: `Daily account limit reached. Your allowance is ${config.maxScreeningsPerDay} screenings and ${config.maxResumesPerDay} resumes per day. Used today: ${usage?.screeningCount ?? 0} screenings and ${usage?.resumeCount ?? 0} resumes.`, code: "DAILY_QUOTA_EXCEEDED" } });
      return;
    }
    userQuotaReserved = true;

    // Parse the job description once for the entire screening run.
    const jdResult = await extractJobDescription(jobDescription);

    // Persist the job posting first.
    const jobPosting = await prisma.jobPosting.create({
      data: {
        title: jdResult.jd.title ?? "Untitled Job",
        rawText: jobDescription,
        extracted: JSON.stringify(jdResult.jd)
      }
    });

    // Create a screening run to group all candidates together.
    const screeningRun = await prisma.screeningRun.create({
      data: {
        userId,
        jobPostingId: jobPosting.id,
        status: "RUNNING"
      }
    });

    const candidates = [];

    try {
      for (const file of files) {
        const extracted = await extractText(
          file.originalname,
          file.buffer,
          file.mimetype
        );

        const resumeResult = await extractResume(extracted.text);

        const matches = await matchRequirements(
          resumeResult.resume,
          jdResult.jd
        );

        const score = calculateScore({
          resume: resumeResult.resume,
          jd: jdResult.jd,
          matches
        });

        // Persist candidate + resume + screening result + requirement matches.
        const candidate = await prisma.candidate.create({
          data: {
            screeningRunId: screeningRun.id,
            name: resumeResult.resume.name,
            email: resumeResult.resume.email,
            phone: resumeResult.resume.phone,

            resume: {
              create: {
                fileName: extracted.fileName,
                rawText: extracted.text,
                extracted: JSON.stringify(resumeResult.resume)
              }
            },

            screeningResult: {
              create: {
                overallScore: score.overallScore,
                decision: score.decision,
                confidence: score.confidence,
                scoreBreakdown: JSON.stringify(score.scoreBreakdown),
                strengths: JSON.stringify(
                  score.matchedRequirements.map(
                    (match) => `${match.requirement}: ${match.relationship}`
                  )
                ),
                concerns: JSON.stringify([
                  ...score.partialRequirements.map(
                    (match) => `Related but not equivalent: ${match.requirement}`
                  ),
                  ...score.missingRequirements.map(
                    (match) => `Missing evidence: ${match.requirement}`
                  )
                ]),
                justification: buildJustification(score),
                requirementMatches: {
                  create: matches.map((match) => ({
                    requirement: match.requirement,
                    category: match.category,
                    relationship: match.relationship,
                    evidence: match.evidence,
                    confidence: match.confidence
                  }))
                }
              }
            }
          }
        });

        candidates.push({
          candidateId: candidate.id,
          overallScore: score.overallScore,
          confidence: score.confidence,
          fileName: extracted.fileName,
          resume: resumeResult.resume,
          matches,
          score
        });
      }

      await prisma.screeningRun.update({
        where: { id: screeningRun.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date()
        }
      });
    } catch (error) {
      await prisma.screeningRun.update({
        where: { id: screeningRun.id },
        data: { status: "FAILED" }
      });

      throw error;
    }

    const ranked = rankCandidates(candidates);

    res.status(200).json({
      success: true,
      screeningRunId: screeningRun.id,
      jobPostingId: jobPosting.id,
      jobDescription: jdResult.jd,
      candidates: ranked,
      meta: {
        candidateCount: ranked.length,
        usedJdFallback: jdResult.usedFallback,
        processedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    const refunds: Promise<unknown>[] = [];
    if (userQuotaReserved && reservedUserId && reservationDateKey) {
      refunds.push(prisma.screeningUsage.updateMany({
        where: {
          userId: reservedUserId,
          dateKey: reservationDateKey,
          screeningCount: { gt: 0 },
          resumeCount: { gte: reservedResumeCount }
        },
        data: {
          screeningCount: { decrement: 1 },
          resumeCount: { decrement: reservedResumeCount }
        }
      }));
    }
    if (globalQuotaReserved && reservationDateKey) {
      refunds.push(prisma.appUsage.updateMany({
        where: {
          dateKey: reservationDateKey,
          screeningCount: { gt: 0 },
          resumeCount: { gte: reservedResumeCount }
        },
        data: {
          screeningCount: { decrement: 1 },
          resumeCount: { decrement: reservedResumeCount }
        }
      }));
    }
    if (refunds.length > 0) {
      const refundResults = await Promise.allSettled(refunds);
      for (const result of refundResults) {
        if (result.status === "rejected") {
          console.error("Failed to refund screening quota after an error.", result.reason);
        }
      }
    }
    next(error);
  }
}

function buildJustification(score: ReturnType<typeof calculateScore>): string {
  const matched = score.matchedRequirements.length;
  const partial = score.partialRequirements.length;
  const missing = score.missingRequirements.length;

  const parts = [
    `Score: ${score.overallScore}/10.`,
    `Decision: ${score.decision}.`,
    `${matched} requirement(s) matched.`,
    `${partial} requirement(s) partially related.`,
    `${missing} requirement(s) have no evidence.`
  ];

  if (score.overriddenByMandatoryGap) {
    parts.push(
      `Decision was capped because the mandatory requirement "${score.overriddenByMandatoryGap}" was not satisfied.`
    );
  }

  return parts.join(" ");
}