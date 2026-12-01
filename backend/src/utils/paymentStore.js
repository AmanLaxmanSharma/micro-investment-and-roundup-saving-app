import Payment from "../models/Payment.js";
import { isMongoAvailable } from "../config/db.js";

const memoryPayments = [];

export const savePaymentOrder = async (userId, data) => {
  if (isMongoAvailable()) {
    return Payment.create({ userId, ...data });
  }
  const payment = {
    _id: `payrec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    status: "created",
    roundUpSuggested: 0,
    roundUpClaimed: false,
    roundUpAmount: 0,
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  memoryPayments.push(payment);
  return payment;
};

export const updatePaymentStatusByOrderId = async (
  orderId,
  { status, gatewayPaymentId },
) => {
  if (isMongoAvailable()) {
    return Payment.findOneAndUpdate(
      { gatewayOrderId: orderId },
      { status, gatewayPaymentId },
      { new: true },
    );
  }
  const pay = memoryPayments.find((p) => p.gatewayOrderId === orderId);
  if (!pay) return null;
  Object.assign(pay, { status, gatewayPaymentId, updatedAt: new Date() });
  return pay;
};

export const getPaymentByOrderId = async (orderId) => {
  if (isMongoAvailable()) {
    return Payment.findOne({ gatewayOrderId: orderId });
  }
  return memoryPayments.find((p) => p.gatewayOrderId === orderId) || null;
};

export const getPaymentByIdForUser = async (id, userId) => {
  if (isMongoAvailable()) {
    return Payment.findOne({ _id: id, userId });
  }
  return (
    memoryPayments.find(
      (p) =>
        p._id.toString() === id.toString() &&
        p.userId.toString() === userId.toString(),
    ) || null
  );
};

export const getPaymentByIdempotencyKey = async (userId, idempotencyKey) => {
  if (!idempotencyKey) return null;
  if (isMongoAvailable()) {
    return Payment.findOne({ userId, idempotencyKey });
  }
  return (
    memoryPayments.find(
      (p) =>
        p.userId.toString() === userId.toString() &&
        p.idempotencyKey === idempotencyKey,
    ) || null
  );
};

export const listPaymentsForUser = async (userId) => {
  if (isMongoAvailable()) {
    return Payment.find({ userId })
      .populate("bankAccountId", "bankName accountNumber upiId")
      .populate("roundUpBankAccountId", "bankName accountNumber")
      .sort({ createdAt: -1 });
  }
  return memoryPayments
    .filter((p) => p.userId.toString() === userId.toString())
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

export const markPaymentRoundUpClaimed = async (
  id,
  userId,
  { roundUpAmount, roundUpBankAccountId },
) => {
  if (isMongoAvailable()) {
    return Payment.findOneAndUpdate(
      { _id: id, userId, status: "captured", roundUpClaimed: false },
      {
        roundUpClaimed: true,
        roundUpAmount,
        roundUpBankAccountId,
      },
      { new: true },
    );
  }

  const pay = memoryPayments.find(
    (p) =>
      p._id.toString() === id.toString() &&
      p.userId.toString() === userId.toString() &&
      p.status === "captured" &&
      !p.roundUpClaimed,
  );
  if (!pay) return null;
  Object.assign(pay, {
    roundUpClaimed: true,
    roundUpAmount,
    roundUpBankAccountId,
    updatedAt: new Date(),
  });
  return pay;
};

export const revertPaymentRoundUpClaim = async (id, userId) => {
  if (isMongoAvailable()) {
    return Payment.findOneAndUpdate(
      { _id: id, userId },
      { roundUpClaimed: false, roundUpAmount: 0, roundUpBankAccountId: null },
      { new: true },
    );
  }
  const pay = memoryPayments.find(
    (p) =>
      p._id.toString() === id.toString() &&
      p.userId.toString() === userId.toString(),
  );
  if (!pay) return null;
  Object.assign(pay, {
    roundUpClaimed: false,
    roundUpAmount: 0,
    roundUpBankAccountId: null,
    updatedAt: new Date(),
  });
  return pay;
};

export const getMemoryPayments = () => memoryPayments;
