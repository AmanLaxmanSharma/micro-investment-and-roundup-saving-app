import {
  getOrCreateWalletForUser,
  listWalletTransactionsForUser,
} from "../utils/walletStore.js";
import {
  executeUnifiedPaymentService,
  redeemWalletToBankService,
} from "../services/paymentService.js";
import { sendSuccess } from "../utils/responseHelper.js";

export const getWalletDetails = async (req, res, next) => {
  try {
    const wallet = await getOrCreateWalletForUser(req.user.id);
    sendSuccess(res, "Wallet balance retrieved successfully", { wallet });
  } catch (error) {
    next(error);
  }
};

export const depositFundsFromBank = async (req, res, next) => {
  try {
    const { amount, bankAccountId, mpin } = req.body;
    const result = await executeUnifiedPaymentService(req.user.id, {
      paymentType: "wallet_topup",
      source: "bank",
      amount,
      bankAccountId,
      mpin,
      recipient: "Sikka Cash Wallet",
      description: "Bank to Sikka Wallet Top-Up",
      category: "topup",
    });
    sendSuccess(res, "Wallet topped up from your bank account successfully", result);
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
