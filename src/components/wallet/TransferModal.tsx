"use client";

import { useState, useEffect } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { ContactItem, TransactionItem, WalletData } from "@/types/wallet";
import { formatRp, getInitials } from "@/lib/format";
import { PinModal } from "./PinModal";
import { AmountKeypad, evalAmountExpr, pressAmountKey } from "./Keypad";

interface TransferModalProps {
  open: boolean;
  balance: number;
  contacts: ContactItem[];
  initialRecipient?: ContactItem | null;
  onClose: () => void;
  onSuccess: (wallet: WalletData, receipt: TransactionItem) => void;
}

export function TransferModal({
  open,
  balance,
  contacts,
  initialRecipient = null,
  onClose,
  onSuccess,
}: TransferModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ContactItem[]>([]);
  const [selected, setSelected] = useState<ContactItem | null>(initialRecipient);
  const [expr, setExpr] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q || !open) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/lookup?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.users || []);
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const numAmount = evalAmountExpr(expr);
  const displayedList = query.trim() ? results : contacts;

  function openPinStep() {
    setError("");
    if (numAmount < 1000) {
      setError("Minimal transfer Rp 1.000.");
      return;
    }
    if (numAmount > balance) {
      setError("Saldo tidak cukup.");
      return;
    }
    setPinError("");
    setPinOpen(true);
  }

  async function submitTransfer(pin: string) {
    if (!selected) return;
    setLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/wallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: selected.email,
          amount: numAmount,
          note,
          pin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || "Transfer gagal.");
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
          {/* Header (.ot) */}
          <div className="flex items-center justify-between pb-3">
            <button
              type="button"
              onClick={selected ? () => setSelected(null) : onClose}
              aria-label={selected ? "Ganti penerima" : "Tutup"}
              className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
            >
              {selected ? "←" : <X className="w-4 h-4" />}
            </button>
            <span className="font-semibold text-base">Kirim uang</span>
            <span className="w-11" />
          </div>

          {!selected ? (
            <div className="flex-1 flex flex-col overflow-hidden gap-3 pt-1">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--mute)] absolute left-4 top-4" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama, email, atau nomor HP"
                  className="w-full bg-[var(--panel2)] rounded-[16px] pl-10 pr-4 py-3.5 text-sm text-[var(--text)] focus:outline-none"
                />
              </div>

              <p className="text-xs text-[var(--mute)] m-0 px-1">
                {query.trim() ? "Hasil pencarian" : "Pernah dikirim"}
              </p>

              <div className="flex-1 overflow-auto divide-y divide-[var(--line)]">
                {displayedList.length === 0 ? (
                  <p className="text-sm text-[var(--mute)] text-center py-8 px-3">
                    {query.trim()
                      ? "Pengguna tidak ditemukan."
                      : "Belum ada nomor yang pernah dikirim. Cari nama, email, atau nomor HP di atas."}
                  </p>
                ) : (
                  displayedList.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelected(c);
                        setError("");
                      }}
                      className="w-full py-3.5 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-[var(--panel2)] text-[var(--lime)] font-semibold text-xs grid place-items-center shrink-0">
                        {getInitials(c.name)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <b className="block text-sm font-semibold truncate">{c.name}</b>
                        <small className="block text-xs text-[var(--mute)] truncate">
                          {c.email} · {c.phone}
                        </small>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--mute)] shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-2">
              {/* Account + Balance Pills (.acc) */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 bg-[var(--panel2)] rounded-full px-3.5 py-1.5 text-xs">
                  <i className="w-6 h-6 rounded-full bg-[var(--lime)] text-[var(--onlime)] grid place-items-center not-italic font-bold">
                    M
                  </i>
                  <span>
                    <b className="block">MEwalletin</b>
                    <small className="text-[var(--mute)] font-num">{formatRp(balance)}</small>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setExpr(String(balance))}
                  className="bg-[var(--panel2)] text-[var(--lime)] rounded-full px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  Maks
                </button>
              </div>

              {/* Giant Amount Display (.amb) */}
              <div className="py-4 text-center space-y-2">
                {/[+−×÷]/.test(expr) ? (
                  <span className="inline-block bg-[var(--panel2)] text-[var(--mute)] rounded-full px-3.5 py-1 text-xs font-num">
                    {expr}
                  </span>
                ) : null}
                <div
                  className={`font-num text-[44px] sm:text-[52px] leading-none ${
                    numAmount ? "text-[var(--text)]" : "text-[var(--mute)]"
                  }`}
                >
                  <small className="text-[0.42em] text-[var(--mute)] mr-2">Rp</small>
                  {numAmount ? numAmount.toLocaleString("id-ID") : "0"}
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tambah catatan (opsional)"
                  className="w-full max-w-[260px] mx-auto block bg-[var(--panel2)] rounded-full px-4 py-1.5 text-xs text-center text-[var(--text)] placeholder:text-[var(--mute)]"
                />
                {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
              </div>

              {/* Calculator Keypad */}
              <AmountKeypad onKey={(k) => { setExpr((p) => pressAmountKey(p, k)); setError(""); }} />

              {/* Bottom Bar (.bot) */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="bg-[var(--panel2)] rounded-full px-4 py-3 text-xs font-medium truncate max-w-[180px] cursor-pointer"
                >
                  Ke {selected.name.split(" ")[0]}
                </button>
                <button
                  type="button"
                  disabled={!numAmount}
                  onClick={openPinStep}
                  className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full px-7 py-3.5 text-sm cursor-pointer disabled:opacity-35"
                >
                  Kirim
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <PinModal
        open={pinOpen}
        title="Konfirmasi Transfer"
        subtitle={selected ? `Kirim ${formatRp(numAmount)} ke ${selected.name}.` : ""}
        loading={loading}
        error={pinError}
        onClose={() => setPinOpen(false)}
        onSubmit={submitTransfer}
      />
    </>
  );
}
