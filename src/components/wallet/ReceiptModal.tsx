"use client";

import { Copy, Printer, X } from "lucide-react";
import { TransactionItem } from "@/types/wallet";
import { formatDateTime, formatRp, txTypeLabel } from "@/lib/format";
import { BurstCheckBadge } from "./BurstCheckBadge";

interface ReceiptModalProps {
  tx: TransactionItem | null;
  fresh?: boolean;
  delayMs?: number;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function ReceiptModal({
  tx,
  fresh = false,
  delayMs = 3500,
  onClose,
  onToast,
}: ReceiptModalProps) {
  if (!tx) return null;

  const token = typeof tx.metadata?.token === "string" ? tx.metadata.token : null;
  const note =
    typeof tx.metadata?.note === "string" && tx.metadata.note !== "-" ? tx.metadata.note : null;
  const vaNumber = typeof tx.metadata?.vaNumber === "string" ? tx.metadata.vaNumber : null;
  const customerNo = typeof tx.metadata?.customerNo === "string" ? tx.metadata.customerNo : null;
  const bank = typeof tx.metadata?.bank === "string" ? tx.metadata.bank : null;

  function copyRef() {
    if (!tx) return;
    navigator.clipboard
      ?.writeText(tx.ref_code)
      .then(() => onToast("Kode referensi disalin"))
      .catch(() => onToast("Gagal menyalin"));
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 space-y-5 animate-modal-pop">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold">{txTypeLabel(tx.type)}</span>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Cetak struk"
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>

        <div id="receipt-printable" className="space-y-4">
          <div className="flex flex-col items-center text-center pt-1">
            <div className="mb-3">
              <BurstCheckBadge key={tx.id} animate={fresh} delayMs={delayMs} />
            </div>
            <h2 className="text-xl font-bold m-0">{tx.title}</h2>
            <p className="font-num text-[34px] leading-tight mt-1 mb-0">
              {formatRp(tx.amount, true)}
            </p>
            <p className="text-xs text-[var(--mute)] mt-1">{formatDateTime(tx.created_at)}</p>
          </div>

          {token ? (
            <div className="rounded-[18px] bg-[var(--panel2)] p-4 text-center">
              <p className="text-xs text-[var(--mute)] mb-1">Token PLN (20 digit)</p>
              <p className="font-num text-lg font-semibold tracking-wider text-[var(--lime)] m-0">
                {token}
              </p>
            </div>
          ) : null}

          <div className="rounded-[18px] bg-[var(--panel2)] px-4 py-1 divide-y divide-[var(--line)] text-sm">
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-[var(--mute)]">Kode referensi</span>
              <button
                type="button"
                onClick={copyRef}
                className="font-num text-[var(--text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {tx.ref_code}
                <Copy className="w-3.5 h-3.5 text-[var(--lime)]" />
              </button>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-[var(--mute)]">Tujuan / sumber</span>
              <span className="text-right font-medium">{tx.counterparty}</span>
            </div>
            {customerNo ? (
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-[var(--mute)]">Nomor pelanggan</span>
                <span className="font-num">{customerNo}</span>
              </div>
            ) : null}
            {vaNumber ? (
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-[var(--mute)]">Nomor VA</span>
                <span className="font-num">{vaNumber}</span>
              </div>
            ) : null}
            {bank ? (
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-[var(--mute)]">Bank</span>
                <span>{bank}</span>
              </div>
            ) : null}
            <div className="py-2.5 flex justify-between gap-3">
              <span className="text-[var(--mute)]">Biaya admin</span>
              <span className="font-num">{tx.fee ? formatRp(tx.fee) : "Gratis"}</span>
            </div>
            {note ? (
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-[var(--mute)]">Catatan</span>
                <span className="text-right">{note}</span>
              </div>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 cursor-pointer"
        >
          Selesai
        </button>
      </div>
    </div>
  );
}
