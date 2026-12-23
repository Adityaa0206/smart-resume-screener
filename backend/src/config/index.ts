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
  maxUploadFileSizeMb: envInt("MAX_UPLOAD_FILE_SIZE_MB", 8),
  maxResumesPerRequest: envInt("MAX_RESUMES_PER_REQUEST", 10),
  maxScreeningsPerDay: envInt("MAX_SCREENINGS_PER_DAY", 10),
  maxResumesPerDay: envInt("MAX_RESUMES_PER_DAY", 30),
  frontendUrl: process.env.FRONTEND_URL?.trim() || "",
  sessionSecret: process.env.SESSION_SECRET || null
};

export const isDemoMode = () => config.geminiApiKey === null;
