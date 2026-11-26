"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";
import { computeExactAge, formatBirthDateId } from "@/components/setup/AgeWheelPicker";
import { BurstCheckBadge, randomLoadingDelayMs } from "@/components/wallet/BurstCheckBadge";

export default function SetupConfirmPage() {
  const router = useRouter();
  const { email, draft, clearDraft } = useSetup();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activatedDelay, setActivatedDelay] = useState<number | null>(null);

  async function handleFinish() {
    setError("");
    if (draft.name.trim().length < 2) {
      router.push("/setup-account/nama");
      return;
    }
    if (!/^08\d{7,12}$/.test(draft.phone)) {
      router.push("/setup-account/nomor-hp");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.birthDate)) {
      router.push("/setup-account/tanggal-lahir");
      return;
    }
    if (draft.password.length < 6) {
      router.push("/setup-account/kata-sandi");
      return;
    }
    if (!/^\d{6}$/.test(draft.pin)) {
      router.push("/setup-account/pin");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengaktifkan dompet.");
        setLoading(false);
        return;
      }
      clearDraft();
      setLoading(false);
      const delayMs = randomLoadingDelayMs();
      setActivatedDelay(delayMs);
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, delayMs + 1100);
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
      setLoading(false);
    }
  }

  if (activatedDelay !== null) {
    return (
      <div className="w-[min(380px,100%)] rounded-[28px] bg-[var(--panel)] p-8 flex flex-col items-center gap-4 text-center animate-modal-pop overflow-visible">
        <BurstCheckBadge animate delayMs={activatedDelay} />
        <div>
          <h2 className="text-xl font-bold m-0">Dompet siap dipakai!</h2>
          <p className="text-sm text-[var(--mute)] mt-1 mb-0">
            Menuju beranda MEwalletin...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[min(380px,100%)] grid gap-4">
      <SetupStepHeader
        step={6}
        backHref="/setup-account/pin"
        title="Cek data akunmu"
        subtitle="Pastikan semua data sudah benar sebelum mengaktifkan dompet."
      />

      <div className="bg-[var(--panel2)] rounded-[18px] px-4 py-1 divide-y divide-[var(--line)] text-sm">
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Nama lengkap</span>
          <b className="text-right">{draft.name || "-"}</b>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Email</span>
          <span className="text-right truncate max-w-[200px]">{email}</span>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Nomor HP</span>
          <span className="font-num">{draft.phone || "-"}</span>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Tanggal lahir &amp; usia</span>
          <span className="text-right">
            {draft.birthDate
              ? `${formatBirthDateId(draft.birthDate)} (${computeExactAge(draft.birthDate)} th)`
              : `${draft.age} tahun`}
          </span>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Kata sandi</span>
          <span className="font-num">••••••••</span>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">PIN transaksi</span>
          <span className="font-num">••••••</span>
        </div>
        <div className="py-3 flex justify-between gap-3">
          <span className="text-[var(--mute)]">Bonus saldo awal</span>
          <b className="font-num text-[var(--lime)]">Rp 100.000</b>
        </div>
      </div>

      <p className="text-[var(--red)] text-sm min-h-5 m-0" role="alert">
        {error}
      </p>

      <button
        type="button"
        disabled={loading}
        onClick={handleFinish}
        className="bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 px-5 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        Aktifkan dompet
      </button>
    </div>
  );
}
