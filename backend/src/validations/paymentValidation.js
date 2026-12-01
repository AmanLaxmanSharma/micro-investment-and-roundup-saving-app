import { body } from "express-validator";

export const paymentIntentRules = [
  body("amount")
    .isFloat({ gt: 0, max: 1000000 })
    .withMessage("Amount must be between ₹0.01 and ₹10,00,000"),
  body("paymentType")
    .optional()
    .isIn([
      "wallet_topup",
      "upi_transfer",
      "bill",
      "merchant",
      "investment",
      "goal_contribution",
    ])
    .withMessage("Invalid payment type"),
];

export const payRules = [
  body("paymentType")
    .isIn([
      "wallet_topup",
      "upi_transfer",
      "bill",
      "merchant",
      "investment",
      "goal_contribution",
    ])
    .withMessage("Invalid payment type"),
  body("source")
    .isIn(["bank", "wallet", "razorpay"])
    .withMessage("Payment source must be bank, wallet, or razorpay"),
  body("amount")
    .isFloat({ gt: 0, max: 1000000 })
    .withMessage("Payment amount must be between ₹0.01 and ₹10,00,000"),
  body("mpin")
    .optional({ values: "falsy" })
    .trim()
    .matches(/^\d{4,6}$/)
    .withMessage("MPIN must be 4 to 6 digits"),
  body("recipient").optional().trim(),
  body("description").optional().trim(),
];

export const roundUpClaimRules = [
  body("customAmount")
    .optional({ values: "falsy" })
    .isFloat({ gt: 0, max: 5000 })
    .withMessage("Round-up amount must be between ₹0.01 and ₹5,000"),
];
