import { body } from "express-validator";

export const bankRules = [
  body("bankName")
    .trim()
    .notEmpty()
    .withMessage("Bank name is required"),
  body("accountHolderName")
    .trim()
    .notEmpty()
    .withMessage("Account holder name is required"),
  body("accountNumber")
    .trim()
    .notEmpty()
    .withMessage("Account number is required")
    .isNumeric()
    .withMessage("Account number must be numeric"),
  body("ifscCode")
    .trim()
    .notEmpty()
    .withMessage("IFSC / Routing code is required"),
  body("accountType")
    .optional()
    .isIn(["checking", "savings", "investment"])
    .withMessage("Account type must be checking, savings or investment"),
  body("isPrimary")
    .optional()
    .isBoolean()
    .withMessage("isPrimary must be a boolean value"),
];

export const bankLoginRules = [
  body("loginIdentifier")
    .trim()
    .notEmpty()
    .withMessage("NetBanking Customer ID or registered mobile is required"),
  body("otp")
    .trim()
    .matches(/^\d{6}$/)
    .withMessage("OTP must be a 6-digit code"),
  body("mpin")
    .trim()
    .matches(/^\d{4,6}$/)
    .withMessage("Payment MPIN must be 4 to 6 digits"),
  body("upiId")
    .optional({ values: "falsy" })
    .trim()
    .matches(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/)
    .withMessage("UPI ID must look like name@bank"),
  body("balance")
    .optional({ values: "falsy" })
    .isFloat({ min: 0, max: 10000000 })
    .withMessage("Opening bank balance must be between 0 and 1,00,00,000"),
];
