import express from "express";
import {
  depositFundsFromBank,
  getWalletDetails,
  getWalletTransactions,
  withdrawFunds,
} from "../controllers/walletController.js";
import { protect } from "../middleware/auth.js";
import { paymentLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.get("/", protect, getWalletDetails);
router.post("/deposit", protect, paymentLimiter, depositFundsFromBank);
router.post("/withdraw", protect, paymentLimiter, withdrawFunds);
router.get("/transactions", protect, getWalletTransactions);

export default router;
