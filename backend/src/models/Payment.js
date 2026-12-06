import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    gateway: {
      type: String,
      required: true,
      enum: ["bank", "wallet"],
      default: "bank",
    },
    bankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BankAccount",
      default: null,
    },
    paymentType: {
      type: String,
      enum: [
        "wallet_topup",
        "upi_transfer",
        "bill",
        "merchant",
        "investment",
        "goal_contribution",
      ],
      default: "wallet_topup",
    },
    recipient: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      trim: true,
      default: "general",
    },
    idempotencyKey: {
      type: String,
      sparse: true,
    },
    gatewayOrderId: {
      type: String,
      required: true,
      unique: true,
    },
    gatewayPaymentId: {
      type: String,
      default: "",
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      get: (v) => (v ? parseFloat(v.toString()) : 0.0),
    },
    currency: {
      type: String,
      required: true,
      default: "INR",
    },
    status: {
      type: String,
      required: true,
      enum: ["created", "captured", "failed"],
      default: "created",
    },
    roundUpSuggested: {
      type: Number,
      default: 0,
    },
    roundUpClaimed: {
      type: Boolean,
      default: false,
    },
    roundUpAmount: {
      type: Number,
      default: 0,
    },
    roundUpBankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BankAccount",
      default: null,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true },
    toObject: { getters: true },
  },
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
