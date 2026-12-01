import { createRoundUpForUser } from "../utils/roundUpStore.js";
import { updateTransactionForUser } from "../utils/transactionStore.js";

/**
 * Calculates spare-change round-off amount to the nearest step (default ₹10).
 * For example: ₹243 -> target ₹250 (roundUp: ₹7.00); ₹250 -> target ₹260 (roundUp: ₹10.00).
 * @param {number|string} rawAmount
 * @param {number} step
 * @returns {{ amount: number, roundedTarget: number, roundUpAmount: number } | null}
 */
export const calculateSuggestedRoundUp = (rawAmount, step = 10) => {
  const amount = Number(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const safeStep = Number(step) > 0 ? Number(step) : 10;
  let roundedTarget = Math.ceil(amount / safeStep) * safeStep;
  let roundUpAmount = parseFloat((roundedTarget - amount).toFixed(2));

  if (roundUpAmount <= 0) {
    roundedTarget = parseFloat((roundedTarget + safeStep).toFixed(2));
    roundUpAmount = parseFloat(safeStep.toFixed(2));
  }

  return {
    amount: parseFloat(amount.toFixed(2)),
    roundedTarget: parseFloat(roundedTarget.toFixed(2)),
    roundUpAmount,
  };
};

/**
 * Evaluates a transaction and calculates round-up savings.
 * If eligible, creates a new RoundUp record and marks transaction as processed.
 * @param {Object} tx - The transaction object.
 * @returns {Object|null} The created round-up record, if any.
 */
export const processTransactionRoundUp = async (tx) => {
  // Only calculate round-ups for withdrawals/spending transactions
  if (tx.type !== "withdrawal" && tx.type !== "round-up") {
    return null;
  }

  // If already processed, skip
  if (tx.isRoundUpProcessed) {
    return null;
  }

  const amount = Number(tx.amount);
  if (isNaN(amount) || amount <= 0) {
    return null;
  }

  // Spare change calculation: e.g., ₹243.00 -> ₹250.00 (round-up: ₹7.00)
  const calc = calculateSuggestedRoundUp(amount, 10);
  if (!calc) return null;

  // Save the RoundUp record
  const roundUpRecord = await createRoundUpForUser(tx.userId, {
    transactionId: tx._id || tx.id,
    transactionAmount: amount,
    amount,
    roundUpAmount: calc.roundUpAmount,
    description: tx.description
      ? `Spare change: ${tx.description}`
      : "Spare change savings",
    status: "saved",
  });

  // Mark the transaction as round-up processed
  await updateTransactionForUser(tx._id || tx.id, tx.userId, {
    isRoundUpProcessed: true,
  });

  return roundUpRecord;
};
