import rateLimit from "express-rate-limit";
import { sendError } from "../utils/responseHelper.js";

/**
 * Creates a standardized express-rate-limit middleware using the API error envelope.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = "Too many requests, please try again later.",
  skipSuccessfulRequests = false,
} = {}) =>
  rateLimit({
    windowMs,
    max,
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      sendError(res, message, [], 429);
    },
  });

// General baseline limiter for all /api routes
export const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests, please try again later.",
});

// Strict brute-force protection for login & registration
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many authentication attempts. Please try again after 15 minutes.",
});

// Strict limiter for bank login / OTP / MPIN authorization
export const bankAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many bank login attempts. Please try again later.",
});

// Limiter for payment, wallet deposit/redemption, and round-up endpoints
export const paymentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 35,
  message: "Too many payment requests. Please wait a few minutes.",
});

// Limiter for AI assistant endpoints to protect Gemini API quota
export const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many AI requests. Please wait a few minutes before asking again.",
});
