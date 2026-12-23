import { Router } from "express";
import { login, logout, register, session } from "../controllers/auth.controller";
import { authRateLimit } from "../middleware/rateLimits";

const router = Router();
router.post("/register", authRateLimit, register);
router.post("/login", authRateLimit, login);
router.get("/session", session);
router.post("/logout", logout);
export const authRouter = router;
