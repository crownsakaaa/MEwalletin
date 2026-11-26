"use client";

import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { BILL_CATEGORIES, BillCategory, BillProvider } from "@/lib/constants";
import { TransactionItem, WalletData } from "@/types/wallet";
import { formatRp } from "@/lib/format";
import { PinModal } from "./PinModal";

interface BillsModalProps {
  open: boolean;
  balance: number;
  onClose: () => void;
  onSuccess: (wallet: WalletData, receipt: TransactionItem) => void;
}

export function BillsModal({ open, balance, onClose, onSuccess }: BillsModalProps) {
  const [cat, setCat] = useState<BillCategory | null>(null);
  const [prov, setProv] = useState<BillProvider | null>(null);
  const [customerNo, setCustomerNo] = useState("");
  const [optionIndex, setOptionIndex] = useState(0);
  const [customAmount, setCustomAmount] = useState("");
  const [error, setError] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const baseAmount = prov?.options
    ? prov.options[optionIndex]?.amount ?? 0
    : parseInt(customAmount.replace(/\D/g, ""), 10) || 0;
  const totalAmount = cat ? baseAmount + cat.fee : 0;

  function validateBill(e: React.FormEvent) {
    e.preventDefault();
    if (!cat || !prov) return;
    setError("");
    const no = customerNo.trim();
    if (cat.inputType === "tel" && !/^08\d{7,12}$/.test(no)) {
      setError("Nomor HP harus diawali 08 (9–14 digit).");
      return;
    }
    if (cat.inputType === "numeric" && !/^\d{6,16}$/.test(no)) {
      setError("Nomor pelanggan harus 6–16 digit angka.");
      return;
    }
    if (cat.inputType === "email" && !/^\S+@\S+\.\S+$/.test(no)) {
      setError("Masukkan alamat email yang benar.");
      return;
    }
    if (!prov.options && baseAmount < 10000) {
      setError("Minimal tagihan Rp 10.000.");
      return;
    }
    if (totalAmount > balance) {
      setError(`Saldo tidak cukup. Total ${formatRp(totalAmount)}.`);
      return;
    }
    setPinError("");
    setPinOpen(true);
  }

  async function submitBill(pin: string) {
    if (!cat || !prov) return;
    setLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/wallet/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: cat.id,
          providerId: prov.id,
          customerNo: customerNo.trim(),
          optionIndex,
          amount: baseAmount,
          pin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || "Pembayaran gagal.");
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
        <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between pb-3">
            <button
              type="button"
              onClick={() => {
                if (prov) {
                  setProv(null);
                  setError("");
                } else if (cat) {
                  setCat(null);
                } else {
                  onClose();
                }
              }}
              aria-label={cat ? "Kembali" : "Tutup"}
              className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
            >
              {cat ? "←" : <X className="w-4 h-4" />}
            </button>
            <b className="text-base font-semibold">
              {prov ? prov.name : cat ? cat.name : "Bayar tagihan"}
            </b>
            <span className="w-11" />
          </div>

          <div className="flex-1 overflow-auto pt-1">
            {!cat ? (
              <div className="grid gap-2">
                {BILL_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCat(c)}
                    className="w-full bg-[var(--panel2)] rounded-[18px] p-3.5 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <span className="w-[42px] h-[42px] rounded-full bg-[var(--panel)] grid place-items-center font-semibold text-[var(--lime)] shrink-0">
                      {c.name[0]}
                    </span>
                    <span className="flex-1">
                      <b className="block text-sm font-semibold">{c.name}</b>
                      <small className="block text-xs text-[var(--mute)]">{c.desc}</small>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
                  </button>
                ))}
              </div>
            ) : !prov ? (
              <div className="grid gap-2">
                {cat.providers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setProv(p);
                      setOptionIndex(0);
                      setCustomAmount("");
                      setError("");
                    }}
                    className="w-full bg-[var(--panel2)] rounded-[18px] p-3.5 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-[12px] bg-[var(--panel)] text-[var(--lime)] font-bold text-xs grid place-items-center shrink-0">
                      {p.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="flex-1 text-sm font-semibold">{p.name}</span>
                    <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
                  </button>
                ))}
              </div>
            ) : (
              <form onSubmit={validateBill} className="space-y-4">
                <label className="grid gap-1.5 text-sm text-[var(--mute)]">
                  {cat.fieldLabel}
                  <input
                    type={cat.inputType === "email" ? "email" : "text"}
                    inputMode={cat.inputType === "email" ? "email" : "numeric"}
                    value={customerNo}
                    onChange={(e) => setCustomerNo(e.target.value)}
                    placeholder={cat.placeholder}
                    className="bg-[var(--panel2)] rounded-[14px] px-4 py-3.5 text-[var(--text)] font-num"
                  />
                </label>

                {prov.options ? (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--mute)] m-0">Pilih paket / nominal</p>
                    <div className="grid grid-cols-2 gap-2">
                      {prov.options.map((o, idx) => (
                        <button
                          key={o.label}
                          type="button"
                          onClick={() => setOptionIndex(idx)}
                          className={`p-3.5 rounded-[16px] bg-[var(--panel2)] text-left border-2 cursor-pointer ${
                            optionIndex === idx ? "border-[var(--lime)]" : "border-transparent"
                          }`}
                        >
                          <b className="block text-sm font-semibold">{o.label}</b>
                          <small className="block text-xs text-[var(--mute)] font-num mt-0.5">
                            {formatRp(o.amount)}
                          </small>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <label className="grid gap-1.5 text-sm text-[var(--mute)]">
                    Jumlah tagihan (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      value={baseAmount ? baseAmount.toLocaleString("id-ID") : ""}
                      onChange={(e) => setCustomAmount(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      placeholder="0"
                      className="bg-[var(--panel2)] rounded-[14px] px-4 py-3.5 text-[var(--text)] font-num text-xl"
                    />
                  </label>
                )}

                <div className="bg-[var(--panel2)] rounded-[18px] px-4 py-1 divide-y divide-[var(--line)] text-sm">
                  <div className="py-2.5 flex justify-between text-[var(--mute)]">
                    <span>Tagihan</span>
                    <b className="text-[var(--text)] font-num">{formatRp(baseAmount)}</b>
                  </div>
                  <div className="py-2.5 flex justify-between text-[var(--mute)]">
                    <span>Biaya admin</span>
                    <b className="text-[var(--text)] font-num">
                      {cat.fee ? formatRp(cat.fee) : "Gratis"}
                    </b>
                  </div>
                  <div className="py-2.5 flex justify-between text-[var(--mute)]">
                    <span>Total</span>
                    <b className="text-[var(--text)] font-num">{formatRp(totalAmount)}</b>
                  </div>
                </div>

                {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}

                <button
                  type="submit"
                  className="w-full bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 text-base cursor-pointer"
                >
                  Bayar {formatRp(totalAmount)}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <PinModal
        open={pinOpen}
        title="Konfirmasi Pembayaran"
        subtitle={`Bayar ${prov?.name || ""} sebesar ${formatRp(totalAmount)}.`}
        loading={loading}
        error={pinError}
        onClose={() => setPinOpen(false)}
        onSubmit={submitBill}
      />
    </>
  );
}
