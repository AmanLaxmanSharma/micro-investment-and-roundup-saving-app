import { useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import { FiLock, FiShield, FiX, FiCheckCircle, FiKey } from "react-icons/fi";

export default function BankLoginModal({ bank, isOpen, onClose, onSuccess }) {
  const [loginIdentifier, setLoginIdentifier] = useState(
    bank?.loginIdentifier || ""
  );
  const [otp, setOtp] = useState("");
  const [mpin, setMpin] = useState("");
  const [upiId, setUpiId] = useState(bank?.upiId || "");
  const [balance, setBalance] = useState(
    bank?.balance !== undefined ? String(bank.balance) : "25000"
  );
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !bank) return null;

  const bankId = bank._id || bank.id;

  const fillDemoBankAuth = () => {
    const slug = (bank.bankName || "bank")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8);
    setLoginIdentifier(`CUST${(bank.accountNumber || "4821").slice(-4)}99`);
    setOtp("123456");
    setMpin("1234");
    if (!upiId) {
      setUpiId(`sikka.user@ok${slug}`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) {
      toast.error("Please enter your NetBanking Customer ID or Mobile.");
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Please enter the 6-digit OTP (demo OTP: 123456).");
      return;
    }
    if (!/^\d{4,6}$/.test(mpin.trim())) {
      toast.error("Please set a 4 to 6 digit Payment MPIN.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/api/banks/${bankId}/login`, {
        loginIdentifier: loginIdentifier.trim(),
        otp: otp.trim(),
        mpin: mpin.trim(),
        upiId: upiId.trim() || undefined,
        balance: balance !== "" ? parseFloat(balance) : undefined,
      });
      toast.success(`${bank.bankName} logged in & authorized for payments!`);
      onSuccess?.(res.data.data.account);
      onClose();
    } catch (err) {
      // Handled by interceptor
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-[#123B5D] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0D2A42] border border-[#16A36A]/40">
              <FiLock className="w-5 h-5 text-[#4ADE80]" />
            </div>
            <div>
              <h3 className="text-base font-bold font-outfit">
                Bank Portal Login
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {bank.bankName} •••• {(bank.accountNumber || "").slice(-4)}
              </p>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 rounded-xl bg-[#DCFCE7]/60 border border-[#16A36A]/30 flex items-center justify-between gap-2">
            <div className="text-xs text-[#123B5D]">
              <span className="font-bold">Simulated Bank Auth:</span> Demo OTP{" "}
              <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded">
                123456
              </code>{" "}
              & MPIN{" "}
              <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded">
                1234
              </code>
            </div>
            <button
              type="button"
              onClick={fillDemoBankAuth}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#123B5D] hover:bg-[#0D2A42] text-white text-[11px] font-bold"
            >
              Auto-Fill
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
              NetBanking Customer ID / Mobile
            </label>
            <input
              type="text"
              value={loginIdentifier}
              onChange={(e) => setLoginIdentifier(e.target.value)}
              placeholder="e.g. CUST482199 or 9876543210"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                6-Digit Bank OTP
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Set Payment MPIN
              </label>
              <div className="relative">
                <input
                  type="password"
                  maxLength={6}
                  value={mpin}
                  onChange={(e) => setMpin(e.target.value.replace(/\D/g, ""))}
                  placeholder="4-6 digits"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                />
                <FiKey className="w-3.5 h-3.5 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                UPI ID (Optional)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@okbank"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Bank Balance (₹)
              </label>
              <input
                type="number"
                step="0.01"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#64748B] bg-[#F5F7FA] p-3 rounded-xl border border-[#E2E8F0]">
            <FiShield className="w-4 h-4 text-[#16A36A] shrink-0" />
            <span>
              Your MPIN is hashed with bcrypt. Sikka never stores your NetBanking password.
            </span>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-[#16A36A] hover:bg-[#138959] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <FiCheckCircle className="w-4 h-4" />
              {submitting ? "Authorizing..." : "Verify & Connect Bank"}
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
      </div>
    </div>
  );
}
