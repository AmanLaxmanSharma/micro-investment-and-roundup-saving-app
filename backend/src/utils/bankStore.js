import mongoose from "mongoose";
import BankAccount from "../models/BankAccount.js";
import User from "../models/User.js";
import { isMongoAvailable } from "../config/db.js";

const memoryBankAccounts = [];

const parseDecimal = (val, fallback = 0) => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  const raw = val.$numberDecimal !== undefined ? val.$numberDecimal : val.toString();
  const num = parseFloat(raw);
  return Number.isFinite(num) ? num : fallback;
};

export const sanitizeBankAccount = (acc) => {
  if (!acc) return null;
  const plain = acc.toObject ? acc.toObject({ getters: true }) : { ...acc };
  const hasMpin = Boolean(plain.mpinHash);
  delete plain.mpinHash;
  if (plain._id && !plain.id) {
    plain.id = plain._id.toString();
  }
  plain.balance = parseFloat(parseDecimal(plain.balance, 0).toFixed(2));
  plain.hasMpin = hasMpin;
  plain.isAuthorized = Boolean(plain.isAuthorized);
  return plain;
};

export const listBankAccountsForUser = async (userId) => {
  if (isMongoAvailable()) {
    let accounts = await BankAccount.find({ userId });
    if (accounts.length === 0) {
      const user = await User.findById(userId);
      const holderName = user
        ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Primary Account Holder"
        : "Primary Account Holder";

      const defaultAcc = await BankAccount.create({
        userId,
        accountHolderName: holderName,
        bankName: "HDFC Bank",
        accountNumber: "987654324821",
        ifscCode: "HDFC0001234",
        accountType: "checking",
        balance: mongoose.Types.Decimal128.fromString("25000.00"),
        upiId: "demo.user@okhdfcbank",
        isAuthorized: false,
        mandateStatus: "inactive",
        isPrimary: true,
        status: "verified",
      });
      accounts = [defaultAcc];
    }
    return accounts.map(sanitizeBankAccount);
  }

  let userAccounts = memoryBankAccounts.filter(
    (acc) => acc.userId.toString() === userId.toString(),
  );
  if (userAccounts.length === 0) {
    const defaultAcc = {
      _id: `bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      accountHolderName: "Primary Account Holder",
      bankName: "HDFC Bank",
      accountNumber: "987654324821",
      ifscCode: "HDFC0001234",
      accountType: "checking",
      balance: 25000.0,
      upiId: "demo.user@okhdfcbank",
      loginIdentifier: "",
      mpinHash: "",
      isAuthorized: false,
      authorizedAt: null,
      mandateStatus: "inactive",
      isPrimary: true,
      status: "verified",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryBankAccounts.push(defaultAcc);
    userAccounts = [defaultAcc];
  }
  return userAccounts.map(sanitizeBankAccount);
};

export const findBankAccountByIdForUser = async (
  id,
  userId,
  { includePin = false } = {},
) => {
  if (isMongoAvailable()) {
    const query = BankAccount.findOne({ _id: id, userId });
    if (includePin) {
      query.select("+mpinHash");
    }
    const acc = await query;
    if (!acc) return null;
    if (includePin) {
      const plain = acc.toObject({ getters: true });
      plain.balance = parseFloat(parseDecimal(plain.balance, 0).toFixed(2));
      return plain;
    }
    return sanitizeBankAccount(acc);
  }

  const acc = memoryBankAccounts.find(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (!acc) return null;
  if (includePin) {
    return { ...acc, balance: parseFloat(parseDecimal(acc.balance, 0).toFixed(2)) };
  }
  return sanitizeBankAccount(acc);
};

export const createBankAccountForUser = async (userId, data) => {
  const initialBalance =
    data.balance !== undefined && !isNaN(parseFloat(data.balance))
      ? Math.max(0, parseFloat(parseFloat(data.balance).toFixed(2)))
      : 25000.0;

  if (isMongoAvailable()) {
    if (data.isPrimary) {
      await BankAccount.updateMany({ userId }, { isPrimary: false });
    }
    const created = await BankAccount.create({
      userId,
      ...data,
      balance: mongoose.Types.Decimal128.fromString(initialBalance.toFixed(2)),
      isAuthorized: false,
      mandateStatus: "inactive",
    });
    return sanitizeBankAccount(created);
  }

  const account = {
    _id: `bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    status: "verified",
    isPrimary: data.isPrimary || false,
    ...data,
    balance: initialBalance,
    upiId: data.upiId || "",
    loginIdentifier: "",
    mpinHash: "",
    isAuthorized: false,
    authorizedAt: null,
    mandateStatus: "inactive",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  if (account.isPrimary) {
    memoryBankAccounts.forEach((acc) => {
      if (acc.userId.toString() === userId.toString()) {
        acc.isPrimary = false;
      }
    });
  }

  memoryBankAccounts.push(account);
  return sanitizeBankAccount(account);
};

export const updateBankAccountForUser = async (id, userId, data) => {
  const safeData = { ...data };
  delete safeData.balance;
  delete safeData.mpinHash;
  delete safeData.isAuthorized;

  if (isMongoAvailable()) {
    if (safeData.isPrimary) {
      await BankAccount.updateMany({ userId }, { isPrimary: false });
    }
    const updated = await BankAccount.findOneAndUpdate({ _id: id, userId }, safeData, {
      new: true,
    });
    return sanitizeBankAccount(updated);
  }

  const acc = memoryBankAccounts.find(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (!acc) return null;

  if (safeData.isPrimary) {
    memoryBankAccounts.forEach((a) => {
      if (a.userId.toString() === userId.toString()) {
        a.isPrimary = false;
      }
    });
  }

  Object.assign(acc, safeData, { updatedAt: new Date() });
  return sanitizeBankAccount(acc);
};

export const authorizeBankAccountForUser = async (
  id,
  userId,
  { loginIdentifier, upiId, mpinHash, balance },
) => {
  if (isMongoAvailable()) {
    const existing = await BankAccount.findOne({ _id: id, userId });
    if (!existing) return null;

    const currentBalance = parseDecimal(existing.balance, 25000.0);
    const nextBalance =
      balance !== undefined && !isNaN(parseFloat(balance))
        ? Math.max(0, parseFloat(parseFloat(balance).toFixed(2)))
        : currentBalance > 0
          ? currentBalance
          : 25000.0;

    const updated = await BankAccount.findOneAndUpdate(
      { _id: id, userId },
      {
        loginIdentifier,
        upiId: upiId || existing.upiId,
        mpinHash,
        balance: mongoose.Types.Decimal128.fromString(nextBalance.toFixed(2)),
        isAuthorized: true,
        authorizedAt: new Date(),
        mandateStatus: "active",
        status: "verified",
      },
      { new: true },
    );
    return sanitizeBankAccount(updated);
  }

  const acc = memoryBankAccounts.find(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (!acc) return null;

  const currentBalance = parseDecimal(acc.balance, 25000.0);
  const nextBalance =
    balance !== undefined && !isNaN(parseFloat(balance))
      ? Math.max(0, parseFloat(parseFloat(balance).toFixed(2)))
      : currentBalance > 0
        ? currentBalance
        : 25000.0;

  Object.assign(acc, {
    loginIdentifier,
    upiId: upiId || acc.upiId,
    mpinHash,
    balance: nextBalance,
    isAuthorized: true,
    authorizedAt: new Date(),
    mandateStatus: "active",
    status: "verified",
    updatedAt: new Date(),
  });
  return sanitizeBankAccount(acc);
};

export const logoutBankAccountForUser = async (id, userId) => {
  if (isMongoAvailable()) {
    const updated = await BankAccount.findOneAndUpdate(
      { _id: id, userId },
      { isAuthorized: false, mandateStatus: "inactive" },
      { new: true },
    );
    return sanitizeBankAccount(updated);
  }

  const acc = memoryBankAccounts.find(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (!acc) return null;
  acc.isAuthorized = false;
  acc.mandateStatus = "inactive";
  acc.updatedAt = new Date();
  return sanitizeBankAccount(acc);
};

export const setPrimaryBankAccountForUser = async (id, userId) => {
  return updateBankAccountForUser(id, userId, { isPrimary: true });
};

export const updateBankAccountBalance = async (id, userId, deltaAmount) => {
  const delta = parseFloat(deltaAmount.toString());
  if (isNaN(delta)) {
    throw new Error("Invalid amount for bank balance update");
  }

  if (isMongoAvailable()) {
    const existing = await BankAccount.findOne({ _id: id, userId });
    if (!existing) return null;

    const currentBalance = parseDecimal(existing.balance, 0);
    const nextBalance = parseFloat((currentBalance + delta).toFixed(2));
    if (nextBalance < 0) {
      throw new Error("Insufficient bank account balance");
    }

    const updated = await BankAccount.findOneAndUpdate(
      { _id: id, userId, balance: existing.balance },
      { balance: mongoose.Types.Decimal128.fromString(nextBalance.toFixed(2)) },
      { new: true },
    );
    if (!updated) {
      throw new Error("Concurrent bank balance update conflict. Please retry.");
    }
    return sanitizeBankAccount(updated);
  }

  const acc = memoryBankAccounts.find(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (!acc) return null;

  const currentBalance = parseDecimal(acc.balance, 0);
  const nextBalance = parseFloat((currentBalance + delta).toFixed(2));
  if (nextBalance < 0) {
    throw new Error("Insufficient bank account balance");
  }

  acc.balance = nextBalance;
  acc.updatedAt = new Date();
  return sanitizeBankAccount(acc);
};

export const deleteBankAccountForUser = async (id, userId) => {
  if (isMongoAvailable()) {
    return BankAccount.findOneAndDelete({ _id: id, userId });
  }

  const index = memoryBankAccounts.findIndex(
    (a) =>
      a._id.toString() === id.toString() &&
      a.userId.toString() === userId.toString(),
  );
  if (index === -1) return null;
  const removed = memoryBankAccounts.splice(index, 1);
  return removed[0];
};

export const getMemoryBankAccounts = () => memoryBankAccounts;
