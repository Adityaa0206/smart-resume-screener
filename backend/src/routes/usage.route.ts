import { Router } from "express";
import { getUsage } from "../controllers/usage.controller";
const router = Router();
router.get("/", getUsage);
export const usageRouter = router;
