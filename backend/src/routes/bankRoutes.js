import express from "express";
import rateLimit from "express-rate-limit";
import {
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
  loginBankAccount,
  logoutBankAccount,
  setPrimaryBankAccount,
  updateBankAccount,
} from "../controllers/bankController.js";
import { protect } from "../middleware/auth.js";
import { bankLoginRules, bankRules } from "../validations/bankValidation.js";
import { validate } from "../middleware/validate.js";
import { sendError } from "../utils/responseHelper.js";

const bankAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    sendError(res, "Too many bank login attempts. Please try again later.", [], 429);
  },
});

const router = express.Router();

router.get("/", protect, listBankAccounts);
router.post("/", protect, bankRules, validate, createBankAccount);
router.put("/:id", protect, bankRules, validate, updateBankAccount);
router.post("/:id/login", protect, bankAuthLimiter, bankLoginRules, validate, loginBankAccount);
router.post("/:id/logout", protect, logoutBankAccount);
router.patch("/:id/primary", protect, setPrimaryBankAccount);
router.delete("/:id", protect, deleteBankAccount);

export default router;
