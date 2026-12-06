import {
  authorizeBankAccountForUser,
  createBankAccountForUser,
  deleteBankAccountForUser,
  findBankAccountByIdForUser,
  listBankAccountsForUser,
  logoutBankAccountForUser,
  setPrimaryBankAccountForUser,
  updateBankAccountForUser,
} from "../utils/bankStore.js";
import { sendSuccess } from "../utils/responseHelper.js";
import { hashPassword } from "../utils/helpers.js";
import CustomError from "../utils/customError.js";

export const listBankAccounts = async (req, res, next) => {
  try {
    const accounts = await listBankAccountsForUser(req.user.id);
    sendSuccess(res, "Bank accounts retrieved successfully", { accounts });
  } catch (error) {
    next(error);
  }
};

export const createBankAccount = async (req, res, next) => {
  try {
    const payload = req.body;
    const created = await createBankAccountForUser(req.user.id, payload);
    sendSuccess(res, "Bank account linked successfully", { account: created }, 201);
  } catch (error) {
    next(error);
  }
};

export const updateBankAccount = async (req, res, next) => {
  try {
    const account = await updateBankAccountForUser(req.params.id, req.user.id, req.body);

    if (!account) {
      throw new CustomError("Bank account not found", 404);
    }

    sendSuccess(res, "Bank account updated successfully", { account });
  } catch (error) {
    next(error);
  }
};

export const loginBankAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { loginIdentifier, otp, mpin, upiId, balance } = req.body;

    const existing = await findBankAccountByIdForUser(id, req.user.id);
    if (!existing) {
      throw new CustomError("Bank account not found", 404);
    }

    // Demo OTP verification: accept simulated OTP 123456 (or any 6-digit code in dev mode)
    if (!/^\d{6}$/.test(String(otp))) {
      throw new CustomError("Invalid 6-digit OTP code", 400);
    }

    const mpinHash = await hashPassword(String(mpin));
    const bankSlug = (existing.bankName || "sikka")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8);
    const derivedUpi =
      upiId ||
      existing.upiId ||
      `${(req.user.email || "user").split("@")[0].replace(/[^a-z0-9._-]/gi, "")}@ok${bankSlug}`;

    const updated = await authorizeBankAccountForUser(id, req.user.id, {
      loginIdentifier,
      upiId: derivedUpi,
      mpinHash,
      balance,
    });

    sendSuccess(res, "Bank account logged in and authorized for payments", {
      account: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const logoutBankAccount = async (req, res, next) => {
  try {
    const updated = await logoutBankAccountForUser(req.params.id, req.user.id);
    if (!updated) {
      throw new CustomError("Bank account not found", 404);
    }
    sendSuccess(res, "Bank session disconnected", { account: updated });
  } catch (error) {
    next(error);
  }
};

export const setPrimaryBankAccount = async (req, res, next) => {
  try {
    const updated = await setPrimaryBankAccountForUser(req.params.id, req.user.id);
    if (!updated) {
      throw new CustomError("Bank account not found", 404);
    }
    sendSuccess(res, "Primary bank account updated", { account: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteBankAccount = async (req, res, next) => {
  try {
    const account = await deleteBankAccountForUser(req.params.id, req.user.id);
    if (!account) {
      throw new CustomError("Bank account not found", 404);
    }

    sendSuccess(res, "Bank account removed successfully");
  } catch (error) {
    next(error);
  }
};
