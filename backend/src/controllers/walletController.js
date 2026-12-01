import {
  getOrCreateWalletForUser,
  listWalletTransactionsForUser,
} from "../utils/walletStore.js";
import {
  createPaymentIntentService,
  capturePaymentService,
  redeemWalletToBankService,
} from "../services/paymentService.js";
import { sendSuccess } from "../utils/responseHelper.js";
import CustomError from "../utils/customError.js";

export const getWalletDetails = async (req, res, next) => {
  try {
    const wallet = await getOrCreateWalletForUser(req.user.id);
    sendSuccess(res, "Wallet balance retrieved successfully", { wallet });
  } catch (error) {
    next(error);
  }
};

export const depositFundsIntent = async (req, res, next) => {
  try {
    const { amount } = req.body;
    if (!amount || parseFloat(amount) <= 0) {
      throw new CustomError("Deposit amount must be greater than zero", 400);
    }

    const order = await createPaymentIntentService(req.user.id, amount);
    sendSuccess(res, "Deposit payment intent created", { order });
  } catch (error) {
    next(error);
  }
};

export const confirmFundsDeposit = async (req, res, next) => {
  try {
    const { gatewayOrderId, gatewayPaymentId, razorpaySignature } = req.body;
    if (!gatewayOrderId) {
      throw new CustomError("Gateway order ID is required", 400);
    }

    const order = await capturePaymentService(
      req.user.id,
      gatewayOrderId,
      gatewayPaymentId,
      razorpaySignature
    );
    sendSuccess(res, "Deposit confirmed and funds allocated to wallet", {
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const withdrawFunds = async (req, res, next) => {
  try {
    const { amount, bankAccountId } = req.body;
    const result = await redeemWalletToBankService(req.user.id, {
      amount,
      bankAccountId,
    });

    sendSuccess(res, "Wallet redeemed to your bank account successfully", result);
  } catch (error) {
    next(error);
  }
};

export const getWalletTransactions = async (req, res, next) => {
  try {
    const transactions = await listWalletTransactionsForUser(req.user.id);
    sendSuccess(res, "Wallet transaction history retrieved", { transactions });
  } catch (error) {
    next(error);
  }
};
