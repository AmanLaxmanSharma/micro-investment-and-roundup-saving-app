import express from "express";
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
import { bankAuthLimiter } from "../middleware/rateLimiter.js";
import { bankLoginRules, bankRules } from "../validations/bankValidation.js";
import { validate } from "../middleware/validate.js";

const router = express.Router();

router.get("/", protect, listBankAccounts);
router.post("/", protect, bankRules, validate, createBankAccount);
router.put("/:id", protect, bankRules, validate, updateBankAccount);
router.post("/:id/login", protect, bankAuthLimiter, bankLoginRules, validate, loginBankAccount);
router.post("/:id/logout", protect, logoutBankAccount);
router.patch("/:id/primary", protect, setPrimaryBankAccount);
router.delete("/:id", protect, deleteBankAccount);

export default router;
