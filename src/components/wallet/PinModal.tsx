"use client";

import { useState, useEffect, useCallback } from "react";
import { Delete, Lock, X, Loader2 } from "lucide-react";

interface PinModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  loading?: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (pin: string) => void;
}

export function PinModal({
  open,
  title = "Masukkan PIN",
  subtitle = "Konfirmasi dengan 6 digit PIN MEwalletin kamu.",
  loading = false,
  error = "",
  onClose,
  onSubmit,
}: PinModalProps) {
  if (!open) return null;
  return (
    <PinModalBody
      title={title}
      subtitle={subtitle}
      loading={loading}
      error={error}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function PinModalBody({
  title,
  subtitle,
  loading,
  error,
  onClose,
  onSubmit,
}: Omit<PinModalProps, "open">) {
  const [pin, setPin] = useState("");

  const handleDigit = useCallback(
    (d: string) => {
      if (loading) return;
      setPin((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + d;
        if (next.length === 6) setTimeout(() => onSubmit(next), 80);
        return next;
      });
    },
    [loading, onSubmit]
  );

  useEffect(() => {
    if (loading) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      else if (/^\d$/.test(e.key)) handleDigit(e.key);
      else if (e.key === "Backspace") setPin((prev) => prev.slice(0, -1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, onClose, handleDigit]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[400px] rounded-[32px] bg-[var(--panel)] p-6">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Tutup PIN"
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[var(--lime)]" />
            {title}
          </span>
          <span className="w-11" />
        </div>

        <p className="text-sm text-[var(--mute)] text-center mb-5">{subtitle}</p>

        {/* 6 PIN dots */}
        <div className="flex items-center justify-center gap-3 mb-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className={`w-10 h-12 rounded-[14px] flex items-center justify-center font-num text-xl transition-colors ${
                idx < pin.length
                  ? "bg-[var(--lime)] text-[var(--onlime)]"
                  : "bg-[var(--panel2)] text-[var(--mute)]"
              }`}
            >
              {idx < pin.length ? "•" : ""}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 text-xs text-[var(--lime)] mb-3">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Memverifikasi PIN...</span>
          </div>
        ) : error ? (
          <p className="text-xs text-[var(--red)] text-center mb-3" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-xs text-[var(--mute)] text-center mb-3">
            PIN akun demo: <b className="text-[var(--text)] font-num">123456</b>
          </p>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="h-14 rounded-[16px] bg-[var(--panel2)] hover:brightness-110 active:scale-[0.98] font-num text-2xl cursor-pointer transition-all"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={loading}
            onClick={() => setPin("")}
            className="h-14 rounded-[16px] bg-[var(--panel2)] text-xs text-[var(--mute)] hover:text-[var(--text)] cursor-pointer"
          >
            Ulang
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit("0")}
            className="h-14 rounded-[16px] bg-[var(--panel2)] hover:brightness-110 active:scale-[0.98] font-num text-2xl cursor-pointer transition-all"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label="Hapus digit PIN"
            className="h-14 rounded-[16px] bg-[var(--panel2)] grid place-items-center text-[var(--mute)] hover:text-[var(--text)] cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
