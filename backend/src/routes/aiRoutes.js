import express from "express";
import { chatWithAiAssistant } from "../controllers/aiController.js";
import { protect } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/chat", protect, aiLimiter, chatWithAiAssistant);

export default router;
