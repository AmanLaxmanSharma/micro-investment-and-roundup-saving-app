import express from "express";
import rateLimit from "express-rate-limit";
import {
  claimRoundUp,
  createPaymentOrder,
  getPaymentHistory,
  payAnywhere,
} from "../controllers/paymentController.js";
import { protect } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  paymentIntentRules,
  payRules,
  roundUpClaimRules,
} from "../validations/paymentValidation.js";
import { sendError } from "../utils/responseHelper.js";

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    sendError(
      res,
      "Too many payment requests. Please wait a few minutes.",
      [],
      429,
    );
  },
});

const router = express.Router();

router.get("/history", protect, getPaymentHistory);
router.post(
  "/intent",
  protect,
  paymentLimiter,
  paymentIntentRules,
  validate,
  createPaymentOrder,
);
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
