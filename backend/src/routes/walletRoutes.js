import express from "express";
import {
  getWalletDetails,
  depositFundsIntent,
  confirmFundsDeposit,
  withdrawFunds,
  getWalletTransactions,
} from "../controllers/walletController.js";
import { protect } from "../middleware/auth.js";
import { paymentLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.get("/", protect, getWalletDetails);
router.post("/deposit", protect, paymentLimiter, depositFundsIntent);
router.post("/confirm-deposit", protect, paymentLimiter, confirmFundsDeposit);
router.post("/withdraw", protect, paymentLimiter, withdrawFunds);
router.get("/transactions", protect, getWalletTransactions);

export default router;
