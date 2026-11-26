"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";

export default function SetupNamePage() {
  const router = useRouter();
  const { email, draft, updateDraft } = useSetup();
  const [name, setName] = useState(draft.name);
  const [error, setError] = useState("");

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Isi nama lengkap minimal 2 huruf.");
      return;
    }
    updateDraft({ name: trimmed });
    router.push("/setup-account/nomor-hp");
  }

  return (
    <form onSubmit={handleNext} className="w-[min(380px,100%)] grid gap-4" noValidate>
      <SetupStepHeader
        step={1}
        title="Siapa nama lengkapmu?"
        subtitle={`Nama ini akan muncul di kartu dan bukti transfer (${email}).`}
      />

      <label className="grid gap-1.5 text-sm text-[var(--mute)]">
        Nama lengkap
        <input
          type="text"
          autoFocus
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            updateDraft({ name: e.target.value });
            setError("");
          }}
          placeholder="Contoh: Daved Pratama"
          className="w-full min-w-0 bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3.5 text-[var(--text)]"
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
