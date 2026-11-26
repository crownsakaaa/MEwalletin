"use client";

import { Delete } from "lucide-react";

export function evalAmountExpr(expr: string): number {
  const tokens = expr.match(/\d+|[+−×÷]/g) || [];
  if (tokens.length && isNaN(Number(tokens[tokens.length - 1]))) {
    tokens.pop();
  }
  if (!tokens.length) return 0;

  const vals: number[] = [Number(tokens[0])];
  const ops: string[] = [];

  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const n = Number(tokens[i + 1]);
    if (op === "×") vals[vals.length - 1] *= n;
    else if (op === "÷") vals[vals.length - 1] = n ? Math.floor(vals[vals.length - 1] / n) : 0;
    else {
      ops.push(op);
      vals.push(n);
    }
  }

  let res = vals[0];
  ops.forEach((op, idx) => {
    res = op === "+" ? res + vals[idx + 1] : res - vals[idx + 1];
  });
  return Math.max(0, Math.round(res));
}

export function pressAmountKey(current: string, key: string): string {
  const ops = "+−×÷";
  if (key === "del") return current.slice(0, -1);
  if (ops.includes(key)) {
    if (!current) return "";
    if (ops.includes(current.slice(-1))) return current.slice(0, -1) + key;
    return current + key;
  }
  const lastNum = (current.match(/\d+$/) || [""])[0];
  if (lastNum.length >= 9 || (key === "000" && !lastNum) || (key === "0" && lastNum === "0")) {
    return current;
  }
  const trimmed = lastNum === "0" ? current.slice(0, -1) : current;
  return trimmed + key;
}

const KEYS = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "000", "0", "del", "+"];

export function AmountKeypad({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2 py-2">
      {KEYS.map((k) => {
        const isOp = "÷×−+".includes(k);
        return (
          <button
            key={k}
            type="button"
            onClick={() => onKey(k)}
            aria-label={k === "del" ? "Hapus" : k}
            className={`h-13 sm:h-14 rounded-[16px] bg-[var(--panel2)] hover:brightness-110 active:scale-[0.98] transition-all font-num cursor-pointer flex items-center justify-center ${
              isOp ? "text-[var(--lime)] text-2xl" : "text-[var(--text)] text-[22px]"
            }`}
          >
            {k === "del" ? <Delete className="w-5 h-5" /> : k}
          </button>
        );
      })}
    </div>
  );
}
