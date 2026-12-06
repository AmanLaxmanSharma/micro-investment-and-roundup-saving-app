import express from "express";
import { getProfile, login, register } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { registerRules, loginRules } from "../validations/authValidation.js";
import { validate } from "../middleware/validate.js";

const router = express.Router();

router.post("/register", authLimiter, registerRules, validate, register);
router.post("/login", authLimiter, loginRules, validate, login);
router.get("/profile", protect, getProfile);

export default router;

