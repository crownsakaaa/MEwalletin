"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";
import { MorphPasswordField } from "@/components/setup/MorphPasswordField";
import { evaluatePassword, MAX_PASSWORD_LENGTH } from "@/lib/password";

export default function SetupPasswordPage() {
  const router = useRouter();
  const { draft, updateDraft } = useSetup();
  const [password, setPassword] = useState(draft.password);
  const [confirmPassword, setConfirmPassword] = useState(draft.password);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");

  const evalResult = evaluatePassword(password);
  const confirmMatches = confirmPassword.length > 0 && confirmPassword === password;
  const confirmTone =
    confirmPassword.length === 0 ? "idle" : confirmMatches ? "lime" : "danger";
  const confirmPercent =
    confirmPassword.length === 0 ? 0 : confirmMatches ? 100 : Math.min(60, Math.round((confirmPassword.length / Math.max(1, password.length)) * 55));

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (!evalResult.isValid) {
      setError(evalResult.message);
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi belum sama.");
      return;
    }
    updateDraft({ password });
    router.push("/setup-account/pin");
  }

  return (
    <form onSubmit={handleNext} className="w-[min(380px,100%)] grid gap-4" noValidate>
      <SetupStepHeader
        step={4}
        backHref="/setup-account/tanggal-lahir"
        title="Buat kata sandi"
        subtitle="Gunakan kata sandi unik (hindari kata sandi umum seperti 123456 atau password)."
      />

      <div className="grid gap-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--mute)]">Kata sandi</span>
          <div className="flex items-center gap-2">
            {evalResult.label ? (
              <span
                className={`text-xs font-medium ${
                  evalResult.tone === "danger"
                    ? "text-[var(--red)]"
                    : evalResult.tone === "warn"
                    ? "text-[#facc15]"
                    : evalResult.tone === "lime"
                    ? "text-[var(--lime)]"
                    : "text-[#4ade80]"
                }`}
              >
                {evalResult.label}
              </span>
            ) : null}
            <span className="text-xs font-num text-[var(--mute)]">
              {password.length}/{MAX_PASSWORD_LENGTH}
            </span>
          </div>
        </div>

        <MorphPasswordField
          value={password}
          onChange={(v) => {
            setPassword(v);
            setError("");
          }}
          showPass={showPass}
          onToggleShow={() => setShowPass((v) => !v)}
          placeholder="8–32 karakter unik"
          maxLength={MAX_PASSWORD_LENGTH}
          autoFocus
          meterPercent={evalResult.percent}
          meterTone={evalResult.tone}
          ariaLabel="Kata sandi"
        />

        <p
          className={`text-xs m-0 min-h-4 ${
            evalResult.tone === "danger" && password.length > 0
              ? "text-[var(--red)]"
              : "text-[var(--mute)]"
          }`}
        >
          {evalResult.message}
        </p>
      </div>

      <div className="grid gap-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--mute)]">Ulangi kata sandi</span>
          {confirmPassword.length > 0 ? (
            <span
              className={`text-xs font-medium ${
                confirmMatches ? "text-[var(--lime)]" : "text-[var(--red)]"
              }`}
            >
              {confirmMatches ? "Cocok" : "Belum sama"}
            </span>
          ) : null}
        </div>

        <MorphPasswordField
          value={confirmPassword}
          onChange={(v) => {
            setConfirmPassword(v);
            setError("");
          }}
          showPass={showPass}
          maxLength={MAX_PASSWORD_LENGTH}
          placeholder="Ketik ulang kata sandi"
          meterPercent={confirmPercent}
          meterTone={confirmTone}
          ariaLabel="Ulangi kata sandi"
        />
      </div>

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
