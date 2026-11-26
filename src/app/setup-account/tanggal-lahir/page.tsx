"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SetupStepHeader, useSetup } from "@/components/setup/SetupProvider";
import {
  AgeWheelPicker,
  BirthWheelValue,
  computeExactAge,
  getDaysInMonth,
} from "@/components/setup/AgeWheelPicker";

export default function SetupBirthDatePage() {
  const router = useRouter();
  const { draft, updateDraft } = useSetup();
  const [day, setDay] = useState<number>(draft.day || 14);
  const [month, setMonth] = useState<number>(draft.month || 5);
  const [year, setYear] = useState<number>(draft.year || 2006);

  function buildBirthDate(d: number, m: number, y: number) {
    const maxD = getDaysInMonth(y, m);
    const safeD = Math.max(1, Math.min(maxD, d));
    const birthDate = `${y}-${String(m).padStart(2, "0")}-${String(safeD).padStart(2, "0")}`;
    return {
      day: safeD,
      month: m,
      year: y,
      age: computeExactAge(birthDate),
      birthDate,
    };
  }

  function handleChange(next: BirthWheelValue) {
    setDay(next.day);
    setMonth(next.month);
    setYear(next.year);
    updateDraft(next);
  }

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    updateDraft(buildBirthDate(day, month, year));
    router.push("/setup-account/kata-sandi");
  }

  return (
    <form onSubmit={handleNext} className="w-[min(420px,100%)] grid gap-4" noValidate>
      <SetupStepHeader
        step={3}
        backHref="/setup-account/nomor-hp"
        title="Kapan tanggal lahirmu?"
        subtitle="Geser roda tanggal, bulan, dan tahun lahirmu."
      />

      <AgeWheelPicker
        day={day}
        month={month}
        year={year}
        onChange={handleChange}
      />

      <button
        type="submit"
        className="bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 px-5 cursor-pointer"
      >
        Lanjut
      </button>
    </form>
  );
}
