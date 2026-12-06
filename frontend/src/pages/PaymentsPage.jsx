import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../services/api";
import { parseAmount } from "../utils/parseAmount";
import BankLoginModal from "../components/payments/BankLoginModal";
import RoundUpPopupModal from "../components/payments/RoundUpPopupModal";
import QrScannerModal from "../components/payments/QrScannerModal";
import {
  FiSend,
  FiSmartphone,
  FiZap,
  FiShield,
  FiLock,
  FiCheckCircle,
  FiClock,
  FiShoppingBag,
  FiCreditCard,
  FiHome,
  FiAlertCircle,
  FiMaximize,
} from "react-icons/fi";

const BILL_PRESETS = [
  { label: "Electricity Bill", recipient: "BESCOM / Tata Power", category: "utilities", amount: "843" },
  { label: "Mobile Recharge", recipient: "Jio / Airtel Prepaid", category: "telecom", amount: "299" },
  { label: "Broadband Fiber", recipient: "Airtel Xstream Fiber", category: "internet", amount: "799" },
  { label: "Food Order", recipient: "Swiggy / Zomato", category: "food", amount: "342" },
  { label: "Grocery & Mart", recipient: "Blinkit / BigBasket", category: "shopping", amount: "465" },
];

export default function PaymentsPage() {
  const [activeTab, setActiveTab] = useState("upi_transfer"); // "upi_transfer" | "bill" | "wallet_topup"
  const [banks, setBanks] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedBankId, setSelectedBankId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("upi");
  const [mpin, setMpin] = useState("");

  const [loginBankTarget, setLoginBankTarget] = useState(null);
  const [roundUpPrompt, setRoundUpPrompt] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const authorizedBanks = banks.filter(
    (b) => b.isAuthorized && b.mandateStatus === "active"
  );
  const unauthorizedBanks = banks.filter(
    (b) => !b.isAuthorized || b.mandateStatus !== "active"
  );

  const loadData = async () => {
    try {
      const [banksRes, walletRes, historyRes] = await Promise.all([
        api.get("/api/banks"),
        api.get("/api/wallet"),
        api.get("/api/payments/history"),
      ]);
      const bankList = banksRes.data.data.accounts || [];
      setBanks(bankList);
      setWallet(walletRes.data.data.wallet);
      setHistory(historyRes.data.data.payments || []);

      const authList = bankList.filter(
        (b) => b.isAuthorized && b.mandateStatus === "active"
      );
      if (authList.length > 0 && !selectedBankId) {
        const primary = authList.find((b) => b.isPrimary) || authList[0];
        setSelectedBankId(primary._id || primary.id);
      }
    } catch (err) {
      toast.error("Unable to load payments dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setRecipient(tab === "wallet_topup" ? "Sikka Cash Wallet" : "");
    setDescription("");
    setCategory(tab === "bill" ? "utilities" : tab === "wallet_topup" ? "topup" : "upi");
  };

  const applyPreset = (preset) => {
    setActiveTab("bill");
    setRecipient(preset.recipient);
    setAmount(preset.amount);
    setCategory(preset.category);
    setDescription(preset.label);
  };

  const handleQrScanned = (parsed) => {
    setActiveTab("upi_transfer");
    setRecipient(parsed.recipient || "");
    if (parsed.amount) {
      setAmount(parsed.amount);
    }
    if (parsed.description) {
      setDescription(parsed.description);
    }
    setCategory("upi");
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);

    if (!selectedBankId) {
      toast.error("Please log into your bank account first to pay.");
      return;
    }
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }
    if (activeTab !== "wallet_topup" && !recipient.trim()) {
      toast.error("Please enter a recipient UPI ID or merchant name.");
      return;
    }
    if (!/^\d{4,6}$/.test(mpin.trim())) {
      toast.error("Enter your 4 to 6 digit bank payment MPIN.");
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `payhub_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const res = await api.post("/api/payments/pay", {
        paymentType: activeTab,
        source: "bank",
        amount: numericAmount,
        bankAccountId: selectedBankId,
        mpin: mpin.trim(),
        recipient: activeTab === "wallet_topup" ? "Sikka Wallet" : recipient.trim(),
        description:
          description.trim() ||
          (activeTab === "wallet_topup"
            ? "Bank to Sikka Wallet Top-Up"
            : `Paid ${recipient.trim()}`),
        category,
        idempotencyKey,
      });

      const data = res.data.data;
      toast.success(`Paid ₹${numericAmount.toFixed(2)} via your logged-in bank!`);
      setAmount("");
      setMpin("");
      setDescription("");
      if (activeTab !== "wallet_topup") {
        setRecipient("");
      }

      await loadData();

      if (data?.roundUpPrompt?.eligible) {
        setRoundUpPrompt(data.roundUpPrompt);
      }
    } catch (err) {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const openClaimRoundUpForPayment = (p) => {
    const paidAmt = parseAmount(p.amount);
    const suggested = Number(p.roundUpSuggested || 10);
    setRoundUpPrompt({
      eligible: true,
      paymentId: p._id || p.id,
      paidAmount: paidAmt,
      suggestedAmount: suggested,
      roundedTarget: paidAmt + suggested,
      defaultBankAccountId:
        p.bankAccountId?._id || p.bankAccountId || selectedBankId,
    });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-3">
        <div className="w-6 h-6 border-2 border-[#16A36A] border-t-transparent rounded-full animate-spin" />
        <span className="text-[#64748B]">Loading payments hub...</span>
      </div>
    );
  }

  const walletBalance = parseAmount(wallet?.balance);

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCFCE7] border border-[#16A36A]/30 text-[#123B5D] text-xs font-bold uppercase tracking-wider mb-2">
            <FiShield className="w-3.5 h-3.5 text-[#16A36A]" /> Pay Anywhere • Auto Round-Off
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-[#123B5D] font-outfit flex items-center gap-3">
            <FiSend className="text-[#16A36A]" />
            Sikka Pay Anywhere Hub
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Pay UPI IDs, bills, or merchants directly from your logged-in bank account and save spare-change round-offs into your Sikka Wallet.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
              Sikka Wallet (Invest / Goals / Redeem Only)
            </span>
            <span className="text-lg font-extrabold font-mono text-[#123B5D]">
              ₹{walletBalance.toFixed(2)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#16A36A] hover:bg-[#138959] text-white text-xs font-bold flex items-center gap-2 self-center shadow-sm transition-all"
          >
            <FiMaximize className="w-4 h-4" /> Scan &amp; Pay QR
          </button>
          <Link
            to="/banks"
            className="px-4 py-2.5 rounded-2xl bg-[#123B5D] hover:bg-[#0D2A42] text-white text-xs font-bold flex items-center gap-2 self-center shadow-sm"
          >
            <FiHome className="w-4 h-4 text-[#4ADE80]" /> Manage Bank Logins
          </Link>
        </div>
      </div>

      {/* Wallet Non-Payable Policy Banner */}
      <div className="p-4 rounded-2xl bg-[#DCFCE7]/50 border border-[#BBF7D0] flex items-start gap-3 text-xs text-[#123B5D]">
        <FiAlertCircle className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" />
        <div>
          <strong>How Sikka Payments & Wallet Work:</strong> External payments (UPI, Bills, Merchants) are paid strictly from your{" "}
          <strong>logged-in Bank Account</strong>. After every payment, a <strong>Round-Off Pop-Up</strong> lets you add spare change from your bank into your{" "}
          <strong>Sikka Wallet</strong> — which can then be invested, added to Goals, or redeemed back to your bank.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Pay Anywhere Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl border border-[#E2E8F0] bg-white shadow-sm space-y-5">
            {/* Mode Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F5F7FA] border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => handleTabSwitch("upi_transfer")}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === "upi_transfer"
                    ? "bg-[#123B5D] text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#1F2937]"
                }`}
              >
                UPI / Transfer
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch("bill")}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === "bill"
                    ? "bg-[#123B5D] text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#1F2937]"
                }`}
              >
                Bills & Pay
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch("wallet_topup")}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === "wallet_topup"
                    ? "bg-[#123B5D] text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#1F2937]"
                }`}
              >
                Bank → Wallet
              </button>
            </div>

            {activeTab === "bill" && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block mb-2">
                  Quick Billers & Merchants:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BILL_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] hover:border-[#16A36A] hover:bg-[#DCFCE7] text-xs font-semibold text-[#1F2937] transition-all"
                    >
                      {p.label} (₹{p.amount})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bank Login Gate */}
            {authorizedBanks.length === 0 ? (
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                  <FiLock className="w-4 h-4 text-amber-600" />
                  Log Into Your Bank Account To Pay
                </div>
                <p className="text-xs text-amber-800">
                  Authorize at least one linked bank account to make instant UPI, bill, or merchant payments.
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
                        Login {b.bankName} (••{(b.accountNumber || "").slice(-4)})
                      </button>
                    ))}
                  </div>
                ) : (
                  <Link
                    to="/banks"
                    className="inline-block px-4 py-2 rounded-xl bg-[#123B5D] text-white text-xs font-bold"
                  >
                    Link a Bank Account
                  </Link>
                )}
              </div>
            ) : (
              <form onSubmit={handlePaySubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Pay From Logged-In Bank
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

                {activeTab !== "wallet_topup" && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        {activeTab === "upi_transfer"
                          ? "Recipient UPI ID / Mobile"
                          : "Merchant / Biller Name"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setScannerOpen(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A36A] hover:text-[#138959]"
                      >
                        <FiMaximize className="w-3.5 h-3.5" /> Scan QR
                      </button>
                    </div>
                    <input
                      type="text"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder={
                        activeTab === "upi_transfer"
                          ? "e.g. friend@okicici or 9876543210"
                          : "e.g. Amazon Pay / BESCOM"
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="243.00"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono font-bold text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                      Bank MPIN
                    </label>
                    <input
                      type="password"
                      maxLength={6}
                      value={mpin}
                      onChange={(e) => setMpin(e.target.value.replace(/\D/g, ""))}
                      placeholder="••••"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm font-mono text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Note / Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Dinner, Coffee, Electricity Bill"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#1F2937] focus:outline-none focus:border-[#16A36A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#16A36A] hover:bg-[#138959] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  <FiCheckCircle className="w-4 h-4" />
                  {submitting
                    ? "Processing Payment..."
                    : activeTab === "wallet_topup"
                      ? `Transfer ₹${amount || "0"} to Sikka Wallet`
                      : `Pay ₹${amount || "0"} Securely`}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right: Payment History & Round-Off Claims */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-[#123B5D] font-outfit flex items-center gap-2">
              <FiClock className="text-[#16A36A]" /> Payment Receipts & Round-Offs
            </h3>
            <span className="text-xs font-semibold text-[#64748B]">
              Total Payments: {history.length}
            </span>
          </div>

          {history.length === 0 ? (
            <div className="p-12 rounded-3xl border border-[#E2E8F0] bg-white text-center space-y-3 shadow-sm">
              <FiShoppingBag className="w-10 h-10 text-[#94A3B8] mx-auto" />
              <p className="text-[#1F2937] font-semibold text-sm">
                No payments made yet.
              </p>
              <p className="text-xs text-[#64748B]">
                Pay any UPI ID, bill, or merchant on the left to see receipts and trigger your spare-change Round-Off pop-up!
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
              {history.map((p) => {
                const pid = p._id || p.id;
                const amt = parseAmount(p.amount);
                const bankLabel = p.bankAccountId?.bankName
                  ? `${p.bankAccountId.bankName} (••${(p.bankAccountId.accountNumber || "").slice(-4)})`
                  : (p.gateway || "bank").toUpperCase();

                return (
                  <div
                    key={pid}
                    className="p-5 rounded-2xl border border-[#E2E8F0] bg-white hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#1F2937]">
                          {p.description || p.recipient || "Sikka Payment"}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] text-[#123B5D]">
                          {(p.paymentType || "payment").replace("_", " ")}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-[#64748B]">
                        <span>Source: {bankLabel}</span>
                        <span>•</span>
                        <span>
                          {new Date(p.createdAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                      <span className="font-mono font-extrabold text-base text-[#1F2937]">
                        ₹{amt.toFixed(2)}
                      </span>
                      {p.roundUpClaimed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#123B5D] border border-[#BBF7D0]">
                          <FiZap className="w-3 h-3 text-[#16A36A]" />
                          Saved +₹{Number(p.roundUpAmount || 0).toFixed(2)} to Wallet
                        </span>
                      ) : p.status === "captured" &&
                        p.roundUpSuggested > 0 &&
                        p.paymentType !== "wallet_topup" &&
                        p.gateway !== "wallet" ? (
                        <button
                          type="button"
                          onClick={() => openClaimRoundUpForPayment(p)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#123B5D] hover:bg-[#0D2A42] text-white"
                        >
                          <FiZap className="w-3 h-3 text-[#4ADE80]" />
                          Save Round-Off ₹{Number(p.roundUpSuggested).toFixed(2)}
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-[#16A36A]">
                          {p.status}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <BankLoginModal
        bank={loginBankTarget}
        isOpen={Boolean(loginBankTarget)}
        onClose={() => setLoginBankTarget(null)}
        onSuccess={(updated) => {
          setSelectedBankId(updated._id || updated.id);
          loadData();
        }}
      />

      <RoundUpPopupModal
        roundUpPrompt={roundUpPrompt}
        authorizedBanks={authorizedBanks}
        isOpen={Boolean(roundUpPrompt)}
        onClose={() => setRoundUpPrompt(null)}
        onSuccess={() => loadData()}
      />

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleQrScanned}
      />
    </div>
  );
}
