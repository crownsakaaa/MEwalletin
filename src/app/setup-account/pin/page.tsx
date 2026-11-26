"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";

export default function SetupPinPage() {
  const router = useRouter();
  const { draft, updateDraft } = useSetup();
  const [pin, setPin] = useState(draft.pin);
  const [confirmPin, setConfirmPin] = useState(draft.pin);
  const [error, setError] = useState("");

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      setError("PIN transaksi harus 6 digit angka.");
      return;
    }
    if (pin !== confirmPin) {
      setError("Konfirmasi PIN belum sama.");
      return;
    }
    updateDraft({ pin });
    router.push("/setup-account/konfirmasi");
  }

  return (
    <form onSubmit={handleNext} className="w-[min(380px,100%)] grid gap-4" noValidate>
      <SetupStepHeader
        step={5}
        backHref="/setup-account/kata-sandi"
        title="Buat PIN transaksi"
        subtitle="Masukkan 6 angka rahasia untuk mengonfirmasi transfer, QRIS, dan tagihan."
      />

      <label className="grid gap-1.5 text-sm text-[var(--mute)]">
        PIN (6 digit)
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoFocus
          required
          value={pin}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setPin(v);
            setError("");
          }}
          placeholder="••••••"
          className="w-full min-w-0 bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3.5 text-[var(--text)] font-num tracking-[0.25em]"
        />
      </label>

      <label className="grid gap-1.5 text-sm text-[var(--mute)]">
        Ulangi PIN
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          required
          value={confirmPin}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setConfirmPin(v);
            setError("");
          }}
          placeholder="••••••"
          className="w-full min-w-0 bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3.5 text-[var(--text)] font-num tracking-[0.25em]"
        />
      </label>

      <p className="text-[var(--red)] text-sm min-h-5 m-0" role="alert">
        {error}
      </p>

      <button
        type="submit"
        className="bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 px-5 cursor-pointer"
      >
        Lanjut
      </button>
    </form>
  );
}
