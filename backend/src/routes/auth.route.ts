import { Router } from "express";
import { login, logout, session } from "../controllers/auth.controller";

const router = Router();
router.post("/login", login);
router.get("/session", session);
router.post("/logout", logout);

export const authRouter = router;
