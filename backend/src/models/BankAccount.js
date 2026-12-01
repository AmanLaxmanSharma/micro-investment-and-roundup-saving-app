import mongoose from "mongoose";

const bankAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    bankName: { type: String, required: true, trim: true },
    accountHolderName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    ifscCode: { type: String, trim: true },
    accountType: {
      type: String,
      enum: ["checking", "savings", "investment"],
      default: "checking",
    },
    balance: {
      type: mongoose.Schema.Types.Decimal128,
      default: 25000.0,
      get: (v) => (v ? parseFloat(v.toString()) : 0.0),
    },
    upiId: { type: String, trim: true, default: "" },
    loginIdentifier: { type: String, trim: true, default: "" },
    mpinHash: { type: String, select: false, default: "" },
    isAuthorized: { type: Boolean, default: false },
    authorizedAt: { type: Date, default: null },
    mandateStatus: {
      type: String,
      enum: ["inactive", "active", "revoked"],
      default: "inactive",
    },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    isPrimary: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { getters: true },
    toObject: { getters: true },
  },
);

bankAccountSchema.index({ userId: 1 });

const BankAccount = mongoose.model("BankAccount", bankAccountSchema);

export default BankAccount;
