import rateLimit from "express-rate-limit";

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { message: "Too many login or sign-up attempts. Try again in 15 minutes.", code: "AUTH_RATE_LIMITED" } }
});

export const screeningRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { message: "Too many screening requests. Please wait a minute and try again.", code: "SCREENING_RATE_LIMITED" } }
});
