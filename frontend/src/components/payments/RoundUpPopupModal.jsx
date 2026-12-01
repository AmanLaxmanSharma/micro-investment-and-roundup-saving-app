import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import { parseAmount } from "../../utils/parseAmount";
import {
  FiZap,
  FiCheckCircle,
  FiArrowRight,
  FiX,
  FiShield,
} from "react-icons/fi";

export default function RoundUpPopupModal({
  roundUpPrompt,
  authorizedBanks = [],
  isOpen,
  onClose,
  onSuccess,
}) {
  const [selectedBankId, setSelectedBankId] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && roundUpPrompt) {
      setCustomAmount(String(roundUpPrompt.suggestedAmount || 10));
      const defaultId =
        roundUpPrompt.defaultBankAccountId ||
        authorizedBanks.find((b) => b.isPrimary)?._id ||
        authorizedBanks[0]?._id ||
        "";
      setSelectedBankId(defaultId);
    }
  }, [isOpen, roundUpPrompt, authorizedBanks]);

  if (!isOpen || !roundUpPrompt) return null;

  const suggested = Number(roundUpPrompt.suggestedAmount || 0);
  const chosenAmount = parseFloat(customAmount);

  const handleProceed = async () => {
    if (!selectedBankId) {
      toast.error("Please log into a bank account in Banks to save round-off spare change.");
      return;
    }
    if (isNaN(chosenAmount) || chosenAmount <= 0) {
      toast.error("Enter a valid round-off amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(
        `/api/payments/${roundUpPrompt.paymentId}/roundup`,
        {
          bankAccountId: selectedBankId,
          customAmount: chosenAmount,
        }
      );
      toast.success(
        `₹${chosenAmount.toFixed(2)} deducted from bank & added to your Sikka Wallet!`
      );
      onSuccess?.(res.data.data);
      onClose();
    } catch (err) {
      // Handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-[#123B5D] to-[#0D2A42] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#16A36A] text-white shadow-sm">
              <FiZap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#4ADE80] block">
                Payment Successful
              </span>
              <h3 className="text-lg font-extrabold font-outfit">
                Save Your Round-Off Change?
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 rounded-2xl bg-[#F5F7FA] border border-[#E2E8F0] flex items-center justify-between text-xs">
            <div>
              <span className="text-[#64748B] block">You Paid</span>
              <span className="text-base font-extrabold font-mono text-[#1F2937]">
                ₹{Number(roundUpPrompt.paidAmount || 0).toFixed(2)}
              </span>
            </div>
            <FiArrowRight className="text-[#94A3B8] w-4 h-4" />
            <div>
              <span className="text-[#64748B] block">Rounded To</span>
              <span className="text-base font-extrabold font-mono text-[#123B5D]">
                ₹{Number(roundUpPrompt.roundedTarget || 0).toFixed(2)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[#64748B] block">Spare Change</span>
              <span className="text-base font-extrabold font-mono text-[#16A36A]">
                +₹{suggested.toFixed(2)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
              Round-Off Amount to Add to Wallet (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono font-bold text-[#123B5D] focus:outline-none focus:border-[#16A36A]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[suggested, 10, 20, 50]
                .filter((v, idx, arr) => v > 0 && arr.indexOf(v) === idx)
                .map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomAmount(String(amt))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono border transition-all ${
                      Number(customAmount) === amt
                        ? "bg-[#DCFCE7] border-[#16A36A] text-[#123B5D]"
                        : "bg-[#F5F7FA] border-[#E2E8F0] text-[#64748B] hover:border-[#16A36A]"
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
              Deduct Round-Off From Logged-In Bank
            </label>
            {authorizedBanks.length === 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                No logged-in bank account available. Log into a bank in the{" "}
                <a href="/banks" className="font-bold underline">
                  Banks
                </a>{" "}
                section to debit round-up savings.
              </div>
            ) : (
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
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#64748B] bg-[#DCFCE7]/50 p-3 rounded-xl border border-[#BBF7D0]">
            <FiShield className="w-4 h-4 text-[#16A36A] shrink-0" />
            <span>
              Proceeding deducts{" "}
              <strong>
                ₹{Number.isFinite(chosenAmount) ? chosenAmount.toFixed(2) : "0.00"}
              </strong>{" "}
              from your bank and credits it straight into your <strong>Sikka Wallet</strong>.
            </span>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={submitting || authorizedBanks.length === 0}
              onClick={handleProceed}
              className="flex-1 py-3 bg-[#16A36A] hover:bg-[#138959] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <FiCheckCircle className="w-4 h-4" />
              {submitting
                ? "Transferring..."
                : `Proceed & Save ₹${Number.isFinite(chosenAmount) ? chosenAmount.toFixed(2) : "0.00"}`}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 border border-[#E2E8F0] text-[#64748B] hover:bg-[#F5F7FA] rounded-xl text-sm font-semibold"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
