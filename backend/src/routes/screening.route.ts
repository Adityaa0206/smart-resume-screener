import { Router } from "express";
import multer from "multer";
import { screenCandidates } from "../controllers/screening.controller";
import { config } from "../config";
import { screeningRateLimit } from "../middleware/rateLimits";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadFileSizeMb * 1024 * 1024,
    files: config.maxResumesPerRequest,
    fields: 1,
    fieldSize: 1024 * 1024,
    parts: config.maxResumesPerRequest + 1
  },
  fileFilter: (_req, file, callback) => {
    const isPdf = file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf");
    if (isPdf) callback(null, true);
    else callback(new Error("Only PDF resumes are accepted."));
  }
});
router.post("/", screeningRateLimit, upload.array("resumes", config.maxResumesPerRequest), screenCandidates);
export const screeningRouter = router;
