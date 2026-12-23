import "dotenv/config";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export const config = {
  port: envInt("PORT", 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || null,
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  maxUploadFileSizeMb: envInt("MAX_UPLOAD_FILE_SIZE_MB", 5),
  maxResumesPerRequest: envInt("MAX_RESUMES_PER_REQUEST", 5),
  maxScreeningsPerDay: envInt("MAX_SCREENINGS_PER_DAY", 3),
  maxResumesPerDay: envInt("MAX_RESUMES_PER_DAY", 5),
  maxGlobalScreeningsPerDay: envInt("MAX_GLOBAL_SCREENINGS_PER_DAY", 6),
  maxGlobalResumesPerDay: envInt("MAX_GLOBAL_RESUMES_PER_DAY", 6),
  frontendUrl: process.env.FRONTEND_URL?.trim().replace(/\\/+$/, "") || "",
  sessionSecret: process.env.SESSION_SECRET?.trim() || null
};

export const isDemoMode = () => config.geminiApiKey === null;
