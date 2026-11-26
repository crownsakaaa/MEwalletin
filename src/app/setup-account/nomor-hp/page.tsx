"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";

export default function SetupPhonePage() {
  const router = useRouter();
  const { draft, updateDraft } = useSetup();
  const [phone, setPhone] = useState(draft.phone);
  const [error, setError] = useState("");

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    const clean = phone.trim();
    if (!/^08\d{7,12}$/.test(clean)) {
      setError("Nomor HP harus diawali 08 dan terdiri dari 9–14 digit.");
      return;
    }
    updateDraft({ phone: clean });
    router.push("/setup-account/tanggal-lahir");
  }

  return (
    <form onSubmit={handleNext} className="w-[min(380px,100%)] grid gap-4" noValidate>
      <SetupStepHeader
        step={2}
        backHref="/setup-account/nama"
        title="Nomor HP aktifmu"
        subtitle="Dipakai untuk menerima transfer dari teman dan membuat nomor Virtual Account."
      />

      <label className="grid gap-1.5 text-sm text-[var(--mute)]">
        Nomor HP
        <input
          type="tel"
          inputMode="numeric"
          autoFocus
          required
          value={phone}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 14);
            setPhone(v);
            updateDraft({ phone: v });
            setError("");
          }}
          placeholder="0812xxxxxxxx"
          className="w-full min-w-0 bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3.5 text-[var(--text)] font-num"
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
