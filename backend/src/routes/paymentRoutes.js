import express from "express";
import {
  claimRoundUp,
  getPaymentHistory,
  payAnywhere,
} from "../controllers/paymentController.js";
import { protect } from "../middleware/auth.js";
import { paymentLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import {
  payRules,
  roundUpClaimRules,
} from "../validations/paymentValidation.js";

const router = express.Router();

router.get("/history", protect, getPaymentHistory);
router.post("/pay", protect, paymentLimiter, payRules, validate, payAnywhere);
router.post(
  "/:id/roundup",
  protect,
  paymentLimiter,
  roundUpClaimRules,
  validate,
  claimRoundUp,
);

export default router;
