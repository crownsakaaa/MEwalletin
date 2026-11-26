"use client";

import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "../BrandMark";

export interface SetupDraft {
  name: string;
  phone: string;
  day: number;
  month: number;
  year: number;
  age: number;
  birthDate: string;
  password: string;
  pin: string;
}

interface SetupContextValue {
  email: string;
  draft: SetupDraft;
  updateDraft: (patch: Partial<SetupDraft>) => void;
  clearDraft: () => void;
}

const STORAGE_KEY = "mew_setup_draft";
const SetupContext = createContext<SetupContextValue | null>(null);

export function SetupProvider({
  initialName,
  email,
  children,
}: {
  initialName: string;
  email: string;
  children: React.ReactNode;
}) {
  const [draft, setDraft] = useState<SetupDraft>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SetupDraft>;
          return {
            name: parsed.name ?? initialName,
            phone: parsed.phone ?? "",
            day: typeof parsed.day === "number" && parsed.day >= 1 && parsed.day <= 31 ? parsed.day : 14,
            month: typeof parsed.month === "number" && parsed.month >= 1 && parsed.month <= 12 ? parsed.month : 5,
            year: typeof parsed.year === "number" && parsed.year >= 1925 && parsed.year <= 2016 ? parsed.year : 2006,
            age: typeof parsed.age === "number" && parsed.age >= 13 && parsed.age <= 99 ? parsed.age : 20,
            birthDate: parsed.birthDate ?? "",
            password: parsed.password ?? "",
            pin: parsed.pin ?? "",
          };
        }
      } catch {
        // ignore storage errors
      }
    }
    return { name: initialName, phone: "", day: 14, month: 5, year: 2006, age: 20, birthDate: "", password: "", pin: "" };
  });

  function updateDraft(patch: Partial<SetupDraft>) {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function clearDraft() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  const pathname = usePathname();

  return (
    <SetupContext.Provider value={{ email, draft, updateDraft, clearDraft }}>
      <section
        className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-8 bg-[var(--bg)] text-[var(--text)]"
        style={{
          background:
            "radial-gradient(65% 45% at 50% 0%, rgba(198,244,50,0.09), transparent 70%), var(--bg)",
        }}
      >
        <div className="flex items-center gap-2 font-bold text-lg mb-8">
          <BrandMark size={30} />
          <span>MEwalletin</span>
        </div>

        <div key={pathname} className="w-full flex justify-center animate-step-in">
          {children}
        </div>
      </section>
    </SetupContext.Provider>
  );
}

export function useSetup() {
  const ctx = useContext(SetupContext);
  if (!ctx) throw new Error("useSetup must be used inside SetupProvider");
  return ctx;
}

export function SetupStepHeader({
  step,
  total = 6,
  backHref,
  title,
  subtitle,
}: {
  step: number;
  total?: number;
  backHref?: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-[var(--panel2)] grid place-items-center text-[var(--text)]"
          >
            ←
          </Link>
        ) : (
          <span className="w-10" />
        )}
        <div className="flex items-center gap-1.5">
          {Array.from({ length: total }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx + 1 === step
                  ? "w-6 bg-[var(--lime)]"
                  : idx + 1 < step
                  ? "w-2 bg-[var(--lime)] opacity-50"
                  : "w-2 bg-[var(--panel2)]"
              }`}
            />
          ))}
        </div>
        <span className="text-xs font-num text-[var(--mute)] w-10 text-right">
          {step}/{total}
        </span>
      </div>

      <div className="text-center">
        <h2 className="m-0 text-[28px] font-bold">{title}</h2>
        <p className="text-[var(--mute)] mt-1 mb-0 text-sm">{subtitle}</p>
      </div>
    </div>
  );
}
