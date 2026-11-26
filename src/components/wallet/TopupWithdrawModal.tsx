"use client";

import { useState } from "react";
import { ChevronRight, Loader2, X } from "lucide-react";
import { TOPUP_CHANNELS, WITHDRAW_BANKS } from "@/lib/constants";
import { TransactionItem, WalletData } from "@/types/wallet";
import { formatRp } from "@/lib/format";
import { PinModal } from "./PinModal";
import { AmountKeypad, evalAmountExpr, pressAmountKey } from "./Keypad";

interface TopupWithdrawModalProps {
  open: boolean;
  initialTab: "topup" | "withdraw";
  balance: number;
  userPhone: string;
  userName: string;
  onClose: () => void;
  onSuccess: (wallet: WalletData, receipt: TransactionItem) => void;
}

export function TopupWithdrawModal({
  open,
  initialTab,
  balance,
  userPhone,
  userName,
  onClose,
  onSuccess,
}: TopupWithdrawModalProps) {
  const [tab, setTab] = useState<"topup" | "withdraw">(initialTab);
  const [channelId, setChannelId] = useState<string>(TOPUP_CHANNELS[0].id);
  const [bankId, setBankId] = useState<string>(WITHDRAW_BANKS[0].id);
  const [step, setStep] = useState<"pick" | "amt">(initialTab === "topup" ? "amt" : "pick");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState(userName);
  const [expr, setExpr] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState("");

  if (!open) return null;

  const numAmount = evalAmountExpr(expr);
  const activeChannel = TOPUP_CHANNELS.find((c) => c.id === channelId) || TOPUP_CHANNELS[0];
  const activeBank = WITHDRAW_BANKS.find((b) => b.id === bankId) || WITHDRAW_BANKS[0];
  const vaPreview = `${activeChannel.code}${userPhone.replace(/^0/, "62")}`;

  async function handleTopup() {
    setError("");
    if (numAmount < 1000 || numAmount > 10000000) {
      setError("Nominal top up antara Rp 1.000 hingga Rp 10.000.000.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, amount: numAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Top up gagal.");
        setLoading(false);
        return;
      }
      setLoading(false);
      onSuccess(data.wallet, data.receipt);
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  function validateWithdraw() {
    setError("");
    if (numAmount < 1000) {
      setError("Minimal tarik dana Rp 1.000.");
      return;
    }
    if (numAmount + activeBank.fee > balance) {
      setError(`Saldo tidak cukup. Total ${formatRp(numAmount + activeBank.fee)}.`);
      return;
    }
    setPinError("");
    setPinOpen(true);
  }

  async function submitWithdraw(pin: string) {
    setLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankId,
          accountNumber,
          accountName,
          amount: numAmount,
          pin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || "Tarik dana gagal.");
        setLoading(false);
        return;
      }
      setLoading(false);
      setPinOpen(false);
      onSuccess(data.wallet, data.receipt);
    } catch {
      setPinError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 flex flex-col max-h-[92vh] animate-modal-pop">
          {/* Header (.ot + .seg) */}
          <div className="flex items-center justify-between pb-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex gap-1 bg-[var(--panel2)] rounded-full p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("topup");
                  setStep("amt");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  tab === "topup"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Top up
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("withdraw");
                  setStep("pick");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  tab === "withdraw"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Tarik dana
              </button>
            </div>
            <span className="w-11" />
          </div>

          {step === "pick" ? (
            <div className="flex-1 overflow-auto space-y-4 pt-1">
              {tab === "topup" ? (
                <div className="divide-y divide-[var(--line)]">
                  {TOPUP_CHANNELS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setChannelId(c.id);
                        setStep("amt");
                      }}
                      className="w-full py-3.5 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span>
                        <b className="block text-sm font-semibold">{c.name}</b>
                        <small className="block text-xs text-[var(--mute)]">
                          {c.fee ? `Biaya admin ${formatRp(c.fee)}` : "Gratis biaya admin"}
                        </small>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <label className="grid gap-1.5 text-xs text-[var(--mute)]">
                    Bank tujuan
                    <select
                      value={bankId}
                      onChange={(e) => setBankId(e.target.value)}
                      className="bg-[var(--panel2)] rounded-[14px] px-4 py-3 text-sm text-[var(--text)]"
                    >
                      {WITHDRAW_BANKS.map((b) => (
                        <option key={b.id} value={b.id} className="bg-[var(--panel)]">
                          {b.name} ({b.fee ? `Admin ${formatRp(b.fee)}` : "Gratis"})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1.5 text-xs text-[var(--mute)]">
                    Nomor rekening
                    <input
                      type="text"
                      inputMode="numeric"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 18))}
                      placeholder="1234567890"
                      className="bg-[var(--panel2)] rounded-[14px] px-4 py-3 text-sm text-[var(--text)] font-num"
                    />
                  </label>

                  <label className="grid gap-1.5 text-xs text-[var(--mute)]">
                    Nama pemilik rekening
                    <input
                      type="text"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="bg-[var(--panel2)] rounded-[14px] px-4 py-3 text-sm text-[var(--text)]"
                    />
                  </label>

                  {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}

                  <button
                    type="button"
                    onClick={() => {
                      if (accountNumber.replace(/\D/g, "").length < 8) {
                        setError("Nomor rekening minimal 8 digit angka.");
                        return;
                      }
                      setError("");
                      setStep("amt");
                    }}
                    className="w-full bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3.5 cursor-pointer"
                  >
                    Lanjut isi nominal
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("pick")}
                  className="bg-[var(--panel2)] rounded-full px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  {tab === "topup" ? activeChannel.name : `${activeBank.name} ••••${accountNumber.slice(-4)}`}
                </button>
                <span className="text-xs text-[var(--mute)] font-num">
                  {tab === "topup" ? `VA ${vaPreview}` : `Saldo ${formatRp(balance)}`}
                </span>
              </div>

              <div className="py-3 text-center space-y-2.5">
                <div
                  className={`font-num text-[44px] sm:text-[52px] leading-none ${
                    numAmount ? "text-[var(--text)]" : "text-[var(--mute)]"
                  }`}
                >
                  <small className="text-[0.42em] text-[var(--mute)] mr-2">Rp</small>
                  {numAmount ? numAmount.toLocaleString("id-ID") : "0"}
                </div>

                {tab === "topup" ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {[1000, 100000, 500000, 1000000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setExpr(String(numAmount + v))}
                        className="bg-[var(--panel2)] text-[var(--lime)] rounded-full px-3.5 py-1.5 text-xs font-num cursor-pointer"
                      >
                        +{v.toLocaleString("id-ID")}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--mute)] m-0">
                    Biaya admin {activeBank.fee ? formatRp(activeBank.fee) : "Gratis"}
                  </p>
                )}

                {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
              </div>

              <AmountKeypad onKey={(k) => { setExpr((p) => pressAmountKey(p, k)); setError(""); }} />

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="bg-[var(--panel2)] rounded-full px-4 py-3 text-xs text-[var(--mute)]">
                  {tab === "topup" ? "Ke saldo MEwalletin" : `Ke ${activeBank.name}`}
                </span>
                <button
                  type="button"
                  disabled={!numAmount || loading}
                  onClick={tab === "topup" ? handleTopup : validateWithdraw}
                  className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full px-7 py-3.5 text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-35"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {tab === "topup" ? "Top up" : "Tarik"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <PinModal
        open={pinOpen}
        title="Konfirmasi Tarik Dana"
        subtitle={`Tarik ${formatRp(numAmount)} ke ${activeBank.name}.`}
        loading={loading}
        error={pinError}
        onClose={() => setPinOpen(false)}
        onSubmit={submitWithdraw}
      />
    </>
  );
}
