import express from "express";
import { chat } from "../controllers/chat.controller.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

// Guest bhi chat kar sakta hai. Login ho to token se role pata chalta hai (tools usi hisaab se milte hain).
router.post("/", optionalAuth, rateLimit({ windowMs: 60_000, max: 12 }), chat);

export default router;
