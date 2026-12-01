import {
  claimPaymentRoundUpService,
  createPaymentIntentService,
  executeUnifiedPaymentService,
  listUserPaymentsService,
} from "../services/paymentService.js";
import { sendSuccess } from "../utils/responseHelper.js";

export const createPaymentOrder = async (req, res, next) => {
  try {
    const { amount, currency, paymentType, recipient, description, category } =
      req.body;
    const order = await createPaymentIntentService(
      req.user.id,
      amount,
      currency || "INR",
      { paymentType, recipient, description, category },
    );
    sendSuccess(res, "Payment order initialized", { order });
  } catch (error) {
    next(error);
  }
};

export const payAnywhere = async (req, res, next) => {
  try {
    const result = await executeUnifiedPaymentService(req.user.id, req.body);
    sendSuccess(res, "Payment completed successfully", result, 201);
  } catch (error) {
    next(error);
  }
};

export const claimRoundUp = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { bankAccountId, customAmount } = req.body;
    const result = await claimPaymentRoundUpService(req.user.id, id, {
      bankAccountId,
      customAmount,
    });
    sendSuccess(
      res,
      "Round-up spare change deducted from bank and added to Sikka Wallet",
      result,
    );
  } catch (error) {
    next(error);
  }
};

export const getPaymentHistory = async (req, res, next) => {
  try {
    const payments = await listUserPaymentsService(req.user.id);
    sendSuccess(res, "Payment history retrieved successfully", { payments });
  } catch (error) {
    next(error);
  }
};
