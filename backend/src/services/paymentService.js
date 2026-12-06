import Razorpay from "razorpay";
import crypto from "crypto";
import { comparePassword } from "../utils/helpers.js";
import {
  getPaymentByIdForUser,
  getPaymentByIdempotencyKey,
  getPaymentByOrderId,
  listPaymentsForUser,
  markPaymentRoundUpClaimed,
  revertPaymentRoundUpClaim,
  savePaymentOrder,
  updatePaymentStatusByOrderId,
} from "../utils/paymentStore.js";
import {
  getOrCreateWalletForUser,
  updateWalletBalance,
  createWalletTransaction,
} from "../utils/walletStore.js";
import {
  findBankAccountByIdForUser,
  listBankAccountsForUser,
  updateBankAccountBalance,
} from "../utils/bankStore.js";
import {
  createTransactionForUser,
  updateTransactionForUser,
} from "../utils/transactionStore.js";
import { createRoundUpForUser } from "../utils/roundUpStore.js";
import { createInvestmentForUser } from "../utils/investmentStore.js";
import { contributeToGoalForUser } from "../utils/goalStore.js";
import { calculateSuggestedRoundUp } from "./roundUpService.js";
import CustomError from "../utils/customError.js";

const EXTERNAL_PAYMENT_TYPES = ["upi_transfer", "bill", "merchant", "wallet_topup"];
const ALL_PAYMENT_TYPES = [
  "wallet_topup",
  "upi_transfer",
  "bill",
  "merchant",
  "investment",
  "goal_contribution",
];

const getRazorpayInstance = () => {
  if (
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_KEY_ID !== "your_razorpay_key_id" &&
    process.env.RAZORPAY_KEY_SECRET !== "your_razorpay_key_secret"
  ) {
    return new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return null;
};

const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  if (!process.env.RAZORPAY_KEY_SECRET) {
    throw new CustomError("Razorpay secret is not configured for verification", 500);
  }
  if (!paymentId || !signature) {
    throw new CustomError("Payment ID and Razorpay signature are required", 400);
  }

  const expectedHex = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const actualBuf = Buffer.from(String(signature), "utf8");

  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    throw new CustomError("Payment verification failed! Invalid signature.", 400);
  }
};

/**
 * Creates a Razorpay Order (or simulated gateway intent when Razorpay keys are absent).
 */
export const createPaymentIntentService = async (
  userId,
  amount,
  currency = "INR",
  metadata = {},
) => {
  const parsedAmount = parseFloat(parseFloat(amount).toFixed(2));
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    throw new CustomError("Invalid payment amount", 400);
  }

  const razorpay = getRazorpayInstance();
  let gateway = "stripe";
  let gatewayOrderId = `pi_${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const amountInPaise = Math.round(parsedAmount * 100);

  if (razorpay) {
    gateway = "razorpay";
    try {
      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: currency || "INR",
        receipt: `rcpt_${Date.now()}`,
        notes: { userId: userId.toString() },
      });
      gatewayOrderId = razorpayOrder.id;
    } catch (err) {
      console.error("Razorpay order creation error:", err);
      throw new CustomError(`Razorpay Order Error: ${err.description || err.message}`, 500);
    }
  }

  const paymentType = ALL_PAYMENT_TYPES.includes(metadata.paymentType)
    ? metadata.paymentType
    : "wallet_topup";

  const order = await savePaymentOrder(userId, {
    gateway,
    gatewayOrderId,
    paymentType,
    recipient: metadata.recipient || "",
    description: metadata.description || "",
    category: metadata.category || "general",
    amount: parsedAmount,
    amountInPaise,
    currency: currency || "INR",
    status: "created",
  });

  const plainOrder = order.toObject ? order.toObject() : order;

  return {
    ...plainOrder,
    keyId: razorpay ? process.env.RAZORPAY_KEY_ID : null,
    amountInPaise,
  };
};

/**
 * Verifies Razorpay HMAC signature & captures checkout payment for wallet top-up.
 */
export const capturePaymentService = async (
  userId,
  gatewayOrderId,
  gatewayPaymentId,
  razorpaySignature,
) => {
  const existingOrder = await getPaymentByOrderId(gatewayOrderId);
  if (!existingOrder) {
    throw new CustomError("Payment transaction not found", 404);
  }

  if (existingOrder.userId.toString() !== userId.toString()) {
    throw new CustomError("Unauthorized payment confirmation", 403);
  }

  if (existingOrder.status === "captured") {
    throw new CustomError("Payment order has already been captured", 400);
  }

  if (existingOrder.gateway === "razorpay") {
    verifyRazorpaySignature(gatewayOrderId, gatewayPaymentId, razorpaySignature);
  }

  const order = await updatePaymentStatusByOrderId(gatewayOrderId, {
    status: "captured",
    gatewayPaymentId: gatewayPaymentId || `pay_${Date.now()}`,
  });

  if (!order) {
    throw new CustomError("Payment transaction not found", 404);
  }

  const amount = parseFloat(order.amount.toString());

  await updateWalletBalance(userId, amount);

  await createWalletTransaction(userId, {
    type: "deposit",
    amount,
    paymentGatewayTransactionId: gatewayPaymentId || `pay_${Date.now()}`,
    status: "success",
  });

  return order;
};

/**
 * Unified "Pay Anywhere" service across the website.
 * Enforces that Sikka Wallet balance CANNOT be used for external payments
 * (only for investments, goal contributions, or redemption to bank).
 */
export const executeUnifiedPaymentService = async (userId, payload) => {
  const {
    paymentType,
    source,
    amount,
    bankAccountId,
    mpin,
    recipient,
    description,
    category,
    idempotencyKey,
    // Investment fields
    portfolioName,
    allocation,
    riskLevel,
    // Goal fields
    goalId,
    // Razorpay fields
    gatewayOrderId,
    gatewayPaymentId,
    razorpaySignature,
  } = payload;

  if (!ALL_PAYMENT_TYPES.includes(paymentType)) {
    throw new CustomError("Invalid payment type", 400);
  }

  if (!["bank", "wallet", "razorpay"].includes(source)) {
    throw new CustomError("Payment source must be bank, wallet, or razorpay", 400);
  }

  const parsedAmount = parseFloat(parseFloat(amount).toFixed(2));
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    throw new CustomError("Payment amount must be greater than zero", 400);
  }

  // Enforce: Sikka Wallet is NOT payable for external transfers/bills/merchants/topups
  if (source === "wallet" && EXTERNAL_PAYMENT_TYPES.includes(paymentType)) {
    throw new CustomError(
      "Sikka Wallet balance cannot be used for external payments. Please pay using your logged-in bank account or Razorpay. Wallet funds are reserved for Investments, Goals, and Bank Redemption.",
      403,
    );
  }

  // Idempotency protection to prevent duplicate payment submission
  if (idempotencyKey) {
    const duplicate = await getPaymentByIdempotencyKey(userId, idempotencyKey);
    if (duplicate) {
      throw new CustomError("Duplicate payment request detected", 409);
    }
  }

  let updatedBank = null;
  let updatedWallet = null;
  let investmentRecord = null;
  let goalRecord = null;
  let resolvedBankId = null;
  let finalGateway = source;
  let finalOrderId = `pay_${paymentType}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  let finalGatewayPaymentId = `txn_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  // 1. Validate and debit funding source
  if (source === "bank") {
    if (!bankAccountId) {
      throw new CustomError("Please select a logged-in bank account to pay", 400);
    }
    if (!mpin) {
      throw new CustomError("Bank payment MPIN is required", 400);
    }

    const bank = await findBankAccountByIdForUser(bankAccountId, userId, {
      includePin: true,
    });
    if (!bank) {
      throw new CustomError("Bank account not found", 404);
    }
    if (!bank.isAuthorized || bank.mandateStatus !== "active") {
      throw new CustomError(
        "Please log into this bank account in the Banks section before making payments",
        403,
      );
    }
    if (!bank.mpinHash) {
      throw new CustomError("Bank MPIN is not configured. Re-login to your bank account.", 403);
    }

    const pinValid = await comparePassword(String(mpin), bank.mpinHash);
    if (!pinValid) {
      throw new CustomError("Invalid bank MPIN. Payment declined.", 401);
    }

    if (bank.balance < parsedAmount) {
      throw new CustomError(
        `Insufficient bank balance (₹${bank.balance.toFixed(2)}) for ₹${parsedAmount.toFixed(2)} payment`,
        400,
      );
    }

    updatedBank = await updateBankAccountBalance(bankAccountId, userId, -parsedAmount);
    resolvedBankId = bankAccountId;
  } else if (source === "wallet") {
    const wallet = await getOrCreateWalletForUser(userId);
    const currentWalletBalance = parseFloat(wallet.balance.toString());
    if (currentWalletBalance < parsedAmount) {
      throw new CustomError(
        `Insufficient Sikka Wallet balance (₹${currentWalletBalance.toFixed(2)})`,
        400,
      );
    }

    updatedWallet = await updateWalletBalance(userId, -parsedAmount);
    await createWalletTransaction(userId, {
      type: "investment_spend",
      amount: parsedAmount,
      paymentGatewayTransactionId: finalGatewayPaymentId,
      status: "success",
    });
  } else if (source === "razorpay") {
    if (!gatewayOrderId) {
      throw new CustomError("Razorpay gateway order ID is required", 400);
    }
    const existingOrder = await getPaymentByOrderId(gatewayOrderId);
    if (!existingOrder) {
      throw new CustomError("Payment order not found", 404);
    }
    if (existingOrder.userId.toString() !== userId.toString()) {
      throw new CustomError("Unauthorized payment order", 403);
    }
    if (existingOrder.status === "captured") {
      throw new CustomError("Payment order has already been captured", 400);
    }
    if (existingOrder.gateway === "razorpay") {
      verifyRazorpaySignature(gatewayOrderId, gatewayPaymentId, razorpaySignature);
    }
    finalGateway = existingOrder.gateway;
    finalOrderId = gatewayOrderId;
    finalGatewayPaymentId = gatewayPaymentId || finalGatewayPaymentId;
  }

  // Helper to roll back funding source if target fulfillment fails
  const rollbackDebit = async () => {
    try {
      if (source === "bank" && resolvedBankId) {
        await updateBankAccountBalance(resolvedBankId, userId, parsedAmount);
      } else if (source === "wallet") {
        await updateWalletBalance(userId, parsedAmount);
      }
    } catch (rollbackErr) {
      console.error("Payment rollback error:", rollbackErr);
    }
  };

  // 2. Fulfill target action
  try {
    if (paymentType === "wallet_topup") {
      updatedWallet = await updateWalletBalance(userId, parsedAmount);
      await createWalletTransaction(userId, {
        type: "deposit",
        amount: parsedAmount,
        paymentGatewayTransactionId: finalGatewayPaymentId,
        status: "success",
      });
    } else if (paymentType === "investment") {
      if (!portfolioName) {
        throw new CustomError("Portfolio name is required for investment", 400);
      }
      investmentRecord = await createInvestmentForUser({
        userId,
        portfolioName,
        amount: parsedAmount,
        allocation: allocation || "balanced",
        riskLevel: riskLevel || "moderate",
        status: "completed",
      });
    } else if (paymentType === "goal_contribution") {
      if (!goalId) {
        throw new CustomError("Goal ID is required for goal contribution", 400);
      }
      goalRecord = await contributeToGoalForUser(goalId, userId, parsedAmount);
      if (!goalRecord) {
        throw new CustomError("Goal not found", 404);
      }
    }
  } catch (err) {
    await rollbackDebit();
    throw err;
  }

  // 3. Log Transaction record
  const txType =
    paymentType === "wallet_topup"
      ? "deposit"
      : paymentType === "investment"
        ? "investment"
        : "withdrawal";

  const txDescription =
    description ||
    (recipient
      ? `${paymentType.replace("_", " ")} to ${recipient}`
      : `${paymentType.replace("_", " ")} payment`);

  const transactionRecord = await createTransactionForUser(userId, {
    bankAccountId: resolvedBankId || undefined,
    type: txType,
    amount: parsedAmount,
    currency: "INR",
    description: txDescription,
    category: category || paymentType,
    status: "completed",
    isRoundUpProcessed: false,
  });

  // 4. Calculate post-payment Round-Off suggestion (for bank/razorpay non-topup payments)
  const isRoundUpEligible =
    source !== "wallet" && paymentType !== "wallet_topup";
  const roundUpCalc = isRoundUpEligible
    ? calculateSuggestedRoundUp(parsedAmount, 10)
    : null;
  const roundUpSuggested = roundUpCalc ? roundUpCalc.roundUpAmount : 0;

  // 5. Save or update Payment record
  let paymentRecord;
  if (source === "razorpay") {
    paymentRecord = await updatePaymentStatusByOrderId(finalOrderId, {
      status: "captured",
      gatewayPaymentId: finalGatewayPaymentId,
    });
    if (paymentRecord) {
      paymentRecord.roundUpSuggested = roundUpSuggested;
      paymentRecord.transactionId = transactionRecord._id || transactionRecord.id;
      if (paymentRecord.save) {
        await paymentRecord.save();
      }
    }
  } else {
    paymentRecord = await savePaymentOrder(userId, {
      gateway: finalGateway,
      bankAccountId: resolvedBankId,
      paymentType,
      recipient: recipient || portfolioName || "",
      description: txDescription,
      category: category || paymentType,
      idempotencyKey: idempotencyKey || undefined,
      gatewayOrderId: finalOrderId,
      gatewayPaymentId: finalGatewayPaymentId,
      amount: parsedAmount,
      currency: "INR",
      status: "captured",
      roundUpSuggested,
      roundUpClaimed: false,
      roundUpAmount: 0,
      transactionId: transactionRecord._id || transactionRecord.id,
    });
  }

  if (!updatedWallet) {
    updatedWallet = await getOrCreateWalletForUser(userId);
  }

  return {
    payment: paymentRecord,
    transaction: transactionRecord,
    investment: investmentRecord,
    goal: goalRecord,
    bank: updatedBank,
    wallet: updatedWallet,
    roundUpPrompt: {
      eligible: Boolean(roundUpCalc && roundUpSuggested > 0),
      paymentId: paymentRecord._id || paymentRecord.id,
      paidAmount: parsedAmount,
      suggestedAmount: roundUpSuggested,
      roundedTarget: roundUpCalc ? roundUpCalc.roundedTarget : parsedAmount,
      defaultBankAccountId: resolvedBankId,
    },
  };
};

/**
 * Deducts the user-confirmed round-off spare change from their logged-in bank account
 * and credits it into their Sikka Wallet. Protected by atomic roundUpClaimed flag.
 */
export const claimPaymentRoundUpService = async (
  userId,
  paymentId,
  { bankAccountId, customAmount } = {},
) => {
  const payment = await getPaymentByIdForUser(paymentId, userId);
  if (!payment) {
    throw new CustomError("Payment record not found", 404);
  }
  if (payment.status !== "captured") {
    throw new CustomError("Round-up is only available for completed payments", 400);
  }
  if (payment.roundUpClaimed) {
    throw new CustomError("Round-up has already been claimed for this payment", 400);
  }

  let targetBankId = bankAccountId || payment.bankAccountId;
  if (!targetBankId) {
    const accounts = await listBankAccountsForUser(userId);
    const primaryAuthorized =
      accounts.find((a) => a.isAuthorized && a.isPrimary) ||
      accounts.find((a) => a.isAuthorized);
    targetBankId = primaryAuthorized ? primaryAuthorized._id || primaryAuthorized.id : null;
  }

  if (!targetBankId) {
    throw new CustomError(
      "Please log into a bank account in the Banks section to debit round-up savings",
      400,
    );
  }

  const bank = await findBankAccountByIdForUser(targetBankId, userId);
  if (!bank) {
    throw new CustomError("Selected bank account not found", 404);
  }
  if (!bank.isAuthorized || bank.mandateStatus !== "active") {
    throw new CustomError(
      "Selected bank account is not logged in / authorized for round-up debit",
      403,
    );
  }

  const requestedAmount =
    customAmount !== undefined && customAmount !== null && customAmount !== ""
      ? parseFloat(parseFloat(customAmount).toFixed(2))
      : parseFloat(Number(payment.roundUpSuggested || 0).toFixed(2));

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > 5000) {
    throw new CustomError("Round-up amount must be between ₹0.01 and ₹5,000.00", 400);
  }

  if (bank.balance < requestedAmount) {
    throw new CustomError(
      `Insufficient bank balance (₹${bank.balance.toFixed(2)}) for ₹${requestedAmount.toFixed(2)} round-up`,
      400,
    );
  }

  // Atomically claim the round-up first to eliminate double-claim races
  const claimedPayment = await markPaymentRoundUpClaimed(paymentId, userId, {
    roundUpAmount: requestedAmount,
    roundUpBankAccountId: targetBankId,
  });

  if (!claimedPayment) {
    throw new CustomError("Round-up has already been claimed for this payment", 400);
  }

  let updatedBank = null;
  try {
    updatedBank = await updateBankAccountBalance(targetBankId, userId, -requestedAmount);
    const updatedWallet = await updateWalletBalance(userId, requestedAmount);

    await createWalletTransaction(userId, {
      type: "deposit",
      amount: requestedAmount,
      paymentGatewayTransactionId: `ROUNDUP_${payment.gatewayOrderId}`,
      status: "success",
    });

    const paidAmt = parseFloat(payment.amount.toString());
    const roundUpRecord = await createRoundUpForUser(userId, {
      transactionId: payment.transactionId || undefined,
      paymentId: payment._id || payment.id,
      transactionAmount: paidAmt,
      amount: paidAmt,
      roundUpAmount: requestedAmount,
      description: `Round-up from ${payment.description || payment.recipient || "payment"}`,
      status: "saved",
    });

    if (payment.transactionId) {
      await updateTransactionForUser(payment.transactionId, userId, {
        isRoundUpProcessed: true,
      });
    }

    return {
      payment: claimedPayment,
      roundUp: roundUpRecord,
      wallet: updatedWallet,
      bank: updatedBank,
    };
  } catch (err) {
    // Roll back claim & bank debit if wallet credit fails
    if (updatedBank) {
      try {
        await updateBankAccountBalance(targetBankId, userId, requestedAmount);
      } catch (rbErr) {
        console.error("Round-up bank rollback error:", rbErr);
      }
    }
    await revertPaymentRoundUpClaim(paymentId, userId);
    throw err;
  }
};

/**
 * Redeems/withdraws money from Sikka Wallet back into a logged-in bank account.
 */
export const redeemWalletToBankService = async (userId, { amount, bankAccountId }) => {
  const withdrawAmount = parseFloat(parseFloat(amount).toFixed(2));
  if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0) {
    throw new CustomError("Withdrawal amount must be greater than zero", 400);
  }

  const wallet = await getOrCreateWalletForUser(userId);
  const balance = parseFloat(wallet.balance.toString());
  if (balance < withdrawAmount) {
    throw new CustomError("Insufficient wallet balance for redemption", 400);
  }

  let targetBankId = bankAccountId;
  if (!targetBankId) {
    const accounts = await listBankAccountsForUser(userId);
    const primaryAuthorized =
      accounts.find((a) => a.isAuthorized && a.isPrimary) ||
      accounts.find((a) => a.isAuthorized);
    targetBankId = primaryAuthorized ? primaryAuthorized._id || primaryAuthorized.id : null;
  }

  if (!targetBankId) {
    throw new CustomError(
      "Please log into a bank account in the Banks section before redeeming wallet funds",
      400,
    );
  }

  const bank = await findBankAccountByIdForUser(targetBankId, userId);
  if (!bank) {
    throw new CustomError("Target bank account not found", 404);
  }
  if (!bank.isAuthorized || bank.mandateStatus !== "active") {
    throw new CustomError(
      "Please log into the target bank account in the Banks section before redeeming",
      403,
    );
  }

  const updatedWallet = await updateWalletBalance(userId, -withdrawAmount);
  let updatedBank;
  try {
    updatedBank = await updateBankAccountBalance(targetBankId, userId, withdrawAmount);
  } catch (err) {
    await updateWalletBalance(userId, withdrawAmount);
    throw err;
  }

  const tx = await createWalletTransaction(userId, {
    type: "withdrawal",
    amount: withdrawAmount,
    paymentGatewayTransactionId: `REDEEM_${bank.bankName.replace(/\s+/g, "").toUpperCase()}_${Date.now()}`,
    status: "success",
  });

  return {
    wallet: updatedWallet,
    bank: updatedBank,
    transaction: tx,
  };
};

export const listUserPaymentsService = async (userId) => {
  return listPaymentsForUser(userId);
};
