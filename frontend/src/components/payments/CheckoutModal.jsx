import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import { parseAmount } from "../../utils/parseAmount";
import BankLoginModal from "./BankLoginModal";
import {
  FiCreditCard,
  FiLock,
  FiX,
  FiCheckCircle,
  FiAlertCircle,
  FiHome,
} from "react-icons/fi";

export default function CheckoutModal({
  isOpen,
  onClose,
  title,
  subtitle,
  paymentType, // "investment" | "goal_contribution" | "merchant" | "upi_transfer" | "bill" | "wallet_topup"
  amount,
  recipient,
  description,
  category,
  allowWallet = false,
  extraPayload = {},
  onPaymentSuccess,
}) {
  const [banks, setBanks] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [source, setSource] = useState(allowWallet ? "wallet" : "bank");
  const [selectedBankId, setSelectedBankId] = useState("");
  const [mpin, setMpin] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loginBankTarget, setLoginBankTarget] = useState(null);

  const authorizedBanks = banks.filter(
    (b) => b.isAuthorized && b.mandateStatus === "active"
  );
  const unauthorizedBanks = banks.filter(
    (b) => !b.isAuthorized || b.mandateStatus !== "active"
  );

  const loadSources = async () => {
    setLoading(true);
    try {
      const [banksRes, walletRes] = await Promise.all([
        api.get("/api/banks"),
        api.get("/api/wallet"),
      ]);
      const bankList = banksRes.data.data.accounts || [];
      setBanks(bankList);
      setWallet(walletRes.data.data.wallet);

      const authList = bankList.filter(
        (b) => b.isAuthorized && b.mandateStatus === "active"
      );
      const primaryAuth = authList.find((b) => b.isPrimary) || authList[0];
      if (primaryAuth) {
        setSelectedBankId(primaryAuth._id || primaryAuth.id);
      }
      if (!allowWallet) {
        setSource("bank");
      }
    } catch (err) {
      toast.error("Unable to load payment sources.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setMpin("");
      setSource(allowWallet ? "wallet" : "bank");
      loadSources();
    }
  }, [isOpen, allowWallet]);

  if (!isOpen) return null;

  const numericAmount = parseFloat(amount || 0);
  const walletBalance = parseAmount(wallet?.balance);

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!numericAmount || numericAmount <= 0) {
      toast.error("Payment amount must be greater than ₹0.");
      return;
    }

    if (source === "wallet") {
      if (!allowWallet) {
        toast.error("Sikka Wallet cannot be used for external payments.");
        return;
      }
      if (walletBalance < numericAmount) {
        toast.error("Insufficient Sikka Wallet balance. Please pay via a logged-in bank or top up.");
        return;
      }
    }

    if (source === "bank") {
      if (!selectedBankId) {
        toast.error("Please log into a bank account first.");
        return;
      }
      if (!/^\d{4,6}$/.test(mpin.trim())) {
        toast.error("Please enter your 4 to 6 digit bank payment MPIN.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `${paymentType}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const res = await api.post("/api/payments/pay", {
        paymentType,
        source,
        amount: numericAmount,
        bankAccountId: source === "bank" ? selectedBankId : undefined,
        mpin: source === "bank" ? mpin.trim() : undefined,
        recipient,
        description,
        category,
        idempotencyKey,
        ...extraPayload,
      });

      toast.success("Payment completed successfully!");
      onPaymentSuccess?.(res.data.data, authorizedBanks);
      onClose();
    } catch (err) {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
        <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-[#123B5D] text-white px-6 py-5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#4ADE80] block">
                Sikka Unified Checkout
              </span>
              <h3 className="text-lg font-extrabold font-outfit">
                {title || "Complete Payment"}
              </h3>
              {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-[#64748B]">
              Loading payment accounts...
            </div>
          ) : (
            <form onSubmit={handlePaySubmit} className="p-6 space-y-5">
              <div className="p-4 rounded-2xl bg-[#F5F7FA] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <span className="text-xs text-[#64748B] block">Payable Amount</span>
                  <span className="text-2xl font-extrabold font-mono text-[#123B5D]">
                    ₹{numericAmount.toFixed(2)}
                  </span>
                </div>
                {recipient && (
                  <div className="text-right">
                    <span className="text-[11px] text-[#64748B] block">Recipient / Target</span>
                    <span className="text-xs font-bold text-[#1F2937]">{recipient}</span>
                  </div>
                )}
              </div>

              {/* Payment Source Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Choose Payment Method
                </label>

                <div className="grid grid-cols-1 gap-2">
                  {allowWallet ? (
                    <button
                      type="button"
                      onClick={() => setSource("wallet")}
                      className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        source === "wallet"
                          ? "border-[#16A36A] bg-[#DCFCE7]/40 ring-1 ring-[#16A36A]"
                          : "border-[#E2E8F0] bg-white hover:border-[#123B5D]/40"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <FiCreditCard className="w-5 h-5 text-[#16A36A]" />
                        <div>
                          <div className="text-sm font-bold text-[#1F2937]">
                            Sikka Wallet Balance
                          </div>
                          <div className="text-xs text-[#64748B] font-mono">
                            Available: ₹{walletBalance.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#DCFCE7] text-[#123B5D]">
                        Instant
                      </span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-[#F5F7FA] border border-[#E2E8F0] text-[11px] text-[#64748B] flex items-center gap-2">
                      <FiAlertCircle className="w-4 h-4 text-[#123B5D] shrink-0" />
                      <span>
                        Sikka Wallet (₹{walletBalance.toFixed(2)}) can only be used for Investments, Goals, or Bank Redemption.
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSource("bank")}
                    className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      source === "bank"
                        ? "border-[#16A36A] bg-[#DCFCE7]/40 ring-1 ring-[#16A36A]"
                        : "border-[#E2E8F0] bg-white hover:border-[#123B5D]/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <FiHome className="w-5 h-5 text-[#123B5D]" />
                      <div>
                        <div className="text-sm font-bold text-[#1F2937]">
                          Logged-In Bank Account (Direct Debit / UPI)
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {authorizedBanks.length > 0
                            ? `${authorizedBanks.length} authorized bank account(s)`
                            : "Log into a linked bank below to pay directly"}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#DCFCE7] text-[#123B5D]">
                      {paymentType === "wallet_topup" ? "Bank → Wallet" : "Round-Off Eligible"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Bank Account & MPIN Section */}
              {source === "bank" && (
                <div className="space-y-3 p-4 rounded-2xl bg-[#F5F7FA] border border-[#E2E8F0]">
                  {authorizedBanks.length === 0 ? (
                    <div className="space-y-2.5 text-xs text-[#64748B]">
                      <p className="font-semibold text-[#1F2937]">
                        You need to log into one of your linked bank accounts before paying with it:
                      </p>
                      {unauthorizedBanks.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {unauthorizedBanks.map((b) => (
                            <button
                              key={b._id || b.id}
                              type="button"
                              onClick={() => setLoginBankTarget(b)}
                              className="px-3 py-2 rounded-xl bg-[#123B5D] hover:bg-[#0D2A42] text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              <FiLock className="w-3.5 h-3.5 text-[#4ADE80]" />
                              Login to {b.bankName} (••{(b.accountNumber || "").slice(-4)})
                            </button>
                          ))}
                        </div>
                      ) : (
                        <a
                          href="/banks"
                          className="inline-block px-3 py-2 rounded-xl bg-[#123B5D] text-white font-bold"
                        >
                          Go to Banks &amp; Link Account
                        </a>
                      )}
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                          Select Logged-In Bank
                        </label>
                        <select
                          value={selectedBankId}
                          onChange={(e) => setSelectedBankId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                        >
                          {authorizedBanks.map((b) => {
                            const id = b._id || b.id;
                            return (
                              <option key={id} value={id}>
                                {b.bankName} (•••• {(b.accountNumber || "").slice(-4)}) — Bal: ₹
                                {parseAmount(b.balance).toFixed(2)}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                          Enter Bank Payment MPIN
                        </label>
                        <input
                          type="password"
                          maxLength={6}
                          value={mpin}
                          onChange={(e) => setMpin(e.target.value.replace(/\D/g, ""))}
                          placeholder="4-6 digit MPIN (e.g. 1234)"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={
                    submitting || (source === "bank" && authorizedBanks.length === 0)
                  }
                  className="flex-1 py-3 bg-[#16A36A] hover:bg-[#138959] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  <FiCheckCircle className="w-4 h-4" />
                  {submitting
                    ? "Processing Payment..."
                    : `Pay ₹${numericAmount.toFixed(2)} Now`}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 border border-[#E2E8F0] text-[#64748B] hover:bg-[#F5F7FA] rounded-xl text-sm font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <BankLoginModal
        bank={loginBankTarget}
        isOpen={Boolean(loginBankTarget)}
        onClose={() => setLoginBankTarget(null)}
        onSuccess={() => loadSources()}
      />
    </>
  );
}
