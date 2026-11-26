"use client";

import { useState } from "react";
import { ChevronRight, Loader2, X } from "lucide-react";
import { CURRENCIES, CurrencyCode } from "@/lib/constants";
import { SavingsGoal, StakingPoolItem, WalletData } from "@/types/wallet";
import { formatRp } from "@/lib/format";
import { AmountKeypad, evalAmountExpr, pressAmountKey } from "./Keypad";

interface SavingsModalProps {
  open: boolean;
  balance: number;
  goals: SavingsGoal[];
  initialGoalId?: string | null;
  onClose: () => void;
  onUpdated: (wallet: WalletData, msg: string) => void;
}

const PRESET_GOALS = ["Liburan", "Dana darurat", "Gadget", "Pendidikan", "Rumah"];

export function SavingsModal({
  open,
  balance,
  goals,
  initialGoalId,
  onClose,
  onUpdated,
}: SavingsModalProps) {
  const initialGoal = initialGoalId ? goals.find((g) => g.id === initialGoalId) || null : null;
  const [view, setView] = useState<"list" | "create" | "target" | "move">(
    initialGoal ? "move" : "list"
  );
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(initialGoal);
  const [moveMode, setMoveMode] = useState<"deposit" | "withdraw">("deposit");
  const [name, setName] = useState("");
  const [expr, setExpr] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const numAmount = evalAmountExpr(expr);

  async function handleCreate() {
    setError("");
    if (numAmount < 10000) {
      setError("Target minimal Rp 10.000.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name: name.trim(), targetAmount: numAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal membuat target.");
        setLoading(false);
        return;
      }
      setLoading(false);
      setName("");
      setExpr("");
      onUpdated(data.wallet, "Target tabungan dibuat");
      setView("list");
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  async function handleMove() {
    if (!selectedGoal) return;
    setError("");
    if (!numAmount) {
      setError("Masukkan jumlah dulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: moveMode, goalId: selectedGoal.id, amount: numAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses tabungan.");
        setLoading(false);
        return;
      }
      setLoading(false);
      onUpdated(
        data.wallet,
        moveMode === "deposit" ? "Berhasil ditabung" : "Berhasil ditarik"
      );
      onClose();
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={() => {
              if (view === "target") setView("create");
              else if (view === "create" || view === "move") {
                setView("list");
                setExpr("");
                setError("");
              } else {
                onClose();
              }
            }}
            aria-label={view === "list" ? "Tutup" : "Kembali"}
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
          >
            {view === "list" ? <X className="w-4 h-4" /> : "←"}
          </button>
          <b className="text-base font-semibold">
            {view === "create"
              ? "Target baru"
              : view === "target"
              ? name
              : view === "move" && selectedGoal
              ? selectedGoal.name
              : "Tabungan"}
          </b>
          <span className="w-11" />
        </div>

        {view === "list" ? (
          <div className="flex-1 overflow-auto divide-y divide-[var(--line)]">
            {goals.map((g) => {
              const pct = g.target_amount
                ? Math.min(100, Math.round((g.current_amount / g.target_amount) * 100))
                : 0;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setSelectedGoal(g);
                    setMoveMode("deposit");
                    setExpr("");
                    setError("");
                    setView("move");
                  }}
                  className="w-full py-3.5 grid gap-2 text-left cursor-pointer"
                >
                  <span className="flex justify-between items-baseline text-sm">
                    <b>{g.name}</b>
                    <small className="text-[var(--mute)] font-num">{pct}%</small>
                  </span>
                  <small className="text-xs text-[var(--mute)] font-num">
                    {formatRp(g.current_amount)} dari {formatRp(g.target_amount)}
                  </small>
                  <span className="block h-1.5 rounded-full bg-[var(--panel2)] overflow-hidden">
                    <i className="block h-full rounded-full bg-[var(--lime)]" style={{ width: `${pct}%` }} />
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setView("create");
                setName("");
                setExpr("");
                setError("");
              }}
              className="w-full py-4 grid gap-1 text-left cursor-pointer"
            >
              <span className="flex justify-between items-center text-sm">
                <b>Buat target baru</b>
                <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
              </span>
              <small className="text-xs text-[var(--mute)]">Contoh: Liburan, dana darurat</small>
            </button>
          </div>
        ) : view === "create" ? (
          <div className="flex-1 flex flex-col justify-between gap-4 pt-2">
            <div className="space-y-3">
              <label className="grid gap-1.5 text-sm text-[var(--mute)]">
                Nama target
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError("");
                  }}
                  placeholder="Contoh: Liburan"
                  className="bg-[var(--panel2)] rounded-[14px] px-4 py-3.5 text-[var(--text)]"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_GOALS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setName(preset)}
                    className="bg-[var(--panel2)] text-[var(--lime)] rounded-full px-3.5 py-2 text-xs cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
            </div>
            <button
              type="button"
              onClick={() => {
                if (name.trim().length < 2) {
                  setError("Isi nama target minimal 2 huruf.");
                  return;
                }
                setExpr("");
                setError("");
                setView("target");
              }}
              className="w-full bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-4 cursor-pointer"
            >
              Lanjut
            </button>
          </div>
        ) : view === "target" ? (
          <div className="flex-1 flex flex-col gap-2">
            <div className="py-3 text-center space-y-2">
              <p className="text-sm text-[var(--mute)] m-0">Berapa target tabunganmu?</p>
              <div
                className={`font-num text-[44px] leading-none ${
                  numAmount ? "text-[var(--text)]" : "text-[var(--mute)]"
                }`}
              >
                <small className="text-[0.42em] text-[var(--mute)] mr-2">Rp</small>
                {numAmount ? numAmount.toLocaleString("id-ID") : "0"}
              </div>
              {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
            </div>
            <AmountKeypad onKey={(k) => { setExpr((p) => pressAmountKey(p, k)); setError(""); }} />
            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="bg-[var(--panel2)] rounded-full px-4 py-3 text-xs text-[var(--mute)]">
                Target tabungan
              </span>
              <button
                type="button"
                disabled={!numAmount || loading}
                onClick={handleCreate}
                className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full px-7 py-3.5 text-sm cursor-pointer disabled:opacity-35"
              >
                {loading ? "Menyimpan..." : "Buat target"}
              </button>
            </div>
          </div>
        ) : selectedGoal ? (
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex gap-1 bg-[var(--panel2)] rounded-full p-1 self-center">
              <button
                type="button"
                onClick={() => {
                  setMoveMode("deposit");
                  setExpr("");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  moveMode === "deposit"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Setor
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoveMode("withdraw");
                  setExpr("");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  moveMode === "withdraw"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Tarik
              </button>
            </div>

            <div className="py-3 text-center space-y-2">
              <div
                className={`font-num text-[44px] leading-none ${
                  numAmount ? "text-[var(--text)]" : "text-[var(--mute)]"
                }`}
              >
                <small className="text-[0.42em] text-[var(--mute)] mr-2">Rp</small>
                {numAmount ? numAmount.toLocaleString("id-ID") : "0"}
              </div>
              <p className="text-xs text-[var(--mute)] m-0 font-num">
                {moveMode === "deposit"
                  ? `Saldo ${formatRp(balance)}`
                  : `Tersedia ${formatRp(selectedGoal.current_amount)}`}
              </p>
              {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
            </div>

            <AmountKeypad onKey={(k) => { setExpr((p) => pressAmountKey(p, k)); setError(""); }} />

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="bg-[var(--panel2)] rounded-full px-4 py-3 text-xs text-[var(--mute)]">
                Tabungan
              </span>
              <button
                type="button"
                disabled={!numAmount || loading}
                onClick={handleMove}
                className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full px-7 py-3.5 text-sm cursor-pointer disabled:opacity-35"
              >
                {loading ? "Memproses..." : moveMode === "deposit" ? "Setor" : "Tarik"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

interface StakingModalProps {
  open: boolean;
  balance: number;
  pools: StakingPoolItem[];
  initialSymbol?: string | null;
  onClose: () => void;
  onUpdated: (wallet: WalletData, msg: string) => void;
}

export function StakingModal({
  open,
  balance,
  pools,
  initialSymbol,
  onClose,
  onUpdated,
}: StakingModalProps) {
  const [selected, setSelected] = useState<StakingPoolItem | null>(() =>
    initialSymbol ? pools.find((p) => p.symbol === initialSymbol) || null : null
  );
  const [action, setAction] = useState<"stake" | "unstake">("stake");
  const [expr, setExpr] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const numAmount = evalAmountExpr(expr);
  const totalStaked = pools.reduce((s, p) => s + p.total, 0);
  const estMonthly = Math.round(pools.reduce((s, p) => s + (p.total * p.apy) / 1200, 0));

  async function submitStake() {
    if (!selected) return;
    setError("");
    if (numAmount < 10000) {
      setError("Minimal nominal Rp 10.000.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/staking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: selected.symbol, action, amount: numAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses staking.");
        setLoading(false);
        return;
      }
      setLoading(false);
      onUpdated(
        data.wallet,
        action === "stake" ? `Stake ${selected.symbol} berhasil` : `Unstake ${selected.symbol} berhasil`
      );
      onClose();
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={selected ? () => { setSelected(null); setExpr(""); setError(""); } : onClose}
            aria-label={selected ? "Kembali" : "Tutup"}
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
          >
            {selected ? "←" : <X className="w-4 h-4" />}
          </button>
          <b className="text-base font-semibold">
            {selected ? selected.symbol : "Staking kripto"}
          </b>
          <span className="w-11" />
        </div>

        {!selected ? (
          <div className="flex-1 overflow-auto pr-2">
            <div className="grid gap-1 pt-1 pb-4">
              <small className="text-xs text-[var(--mute)]">Total di-stake</small>
              <div className="font-num text-[30px] leading-tight">
                <span className="opacity-50 mr-1">Rp</span>
                {totalStaked.toLocaleString("id-ID")}
              </div>
              <small className="text-xs text-[var(--mute)] font-num">
                Estimasi {formatRp(estMonthly)} per bulan
              </small>
            </div>

            <div className="flex justify-between text-xs text-[var(--mute)] pb-2 border-b border-[var(--line)]">
              <span>Aset</span>
              <span>Imbal hasil</span>
            </div>

            <div className="divide-y divide-[var(--line)]">
              {pools.map((p) => (
                <button
                  key={p.symbol}
                  type="button"
                  onClick={() => {
                    setSelected(p);
                    setAction("stake");
                    setExpr("");
                    setError("");
                  }}
                  className="w-full py-3.5 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className="w-9 h-9 rounded-full grid place-items-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: p.color }}
                  >
                    {p.symbol.slice(0, 3)}
                  </span>
                  <span className="grid gap-0.5">
                    <b className="text-sm font-semibold">{p.symbol}</b>
                    <small className="text-xs text-[var(--mute)]">{p.name}</small>
                  </span>
                  <span className="ml-auto text-right grid gap-0.5">
                    <b className="font-num text-base font-medium">{p.apy}%</b>
                    <small className="text-xs text-[var(--mute)] font-num">
                      {p.total > 0 ? `${formatRp(p.total)} di-stake` : "per tahun"}
                    </small>
                  </span>
                </button>
              ))}
            </div>

            <p className="text-xs text-[var(--mute)] mt-3 mb-0">
              Bunga contoh, bukan data pasar. Belum terhubung ke jaringan kripto.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex gap-1 bg-[var(--panel2)] rounded-full p-1 self-center">
              <button
                type="button"
                onClick={() => {
                  setAction("stake");
                  setExpr("");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  action === "stake"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Stake
              </button>
              <button
                type="button"
                onClick={() => {
                  setAction("unstake");
                  setExpr("");
                  setError("");
                }}
                className={`px-4 py-2 rounded-full text-xs cursor-pointer ${
                  action === "unstake"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Tarik
              </button>
            </div>

            <div className="py-3 text-center space-y-2">
              <div
                className={`font-num text-[44px] leading-none ${
                  numAmount ? "text-[var(--text)]" : "text-[var(--mute)]"
                }`}
              >
                <small className="text-[0.42em] text-[var(--mute)] mr-2">Rp</small>
                {numAmount ? numAmount.toLocaleString("id-ID") : "0"}
              </div>
              <p className="text-xs text-[var(--mute)] m-0 font-num">
                {action === "stake"
                  ? `Saldo ${formatRp(balance)}`
                  : `Tersedia ${formatRp(selected.total)}`}
              </p>
              {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}
            </div>

            <AmountKeypad onKey={(k) => { setExpr((p) => pressAmountKey(p, k)); setError(""); }} />

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="bg-[var(--panel2)] rounded-full px-4 py-3 text-xs text-[var(--mute)]">
                Staking {selected.symbol}
              </span>
              <button
                type="button"
                disabled={!numAmount || loading}
                onClick={submitStake}
                className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full px-7 py-3.5 text-sm cursor-pointer disabled:opacity-35"
              >
                {loading ? "Memproses..." : action === "stake" ? "Stake" : "Tarik"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface FxModalProps {
  open: boolean;
  balance: number;
  fxBalances: Record<string, number>;
  rates: Record<string, number>;
  rateSource: string;
  onClose: () => void;
  onUpdated: (wallet: WalletData, msg: string) => void;
}

export function FxModal({
  open,
  balance,
  fxBalances,
  rates,
  rateSource,
  onClose,
  onUpdated,
}: FxModalProps) {
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [idrAmount, setIdrAmount] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const numIdr = parseInt(idrAmount.replace(/\D/g, ""), 10) || 0;
  const rate = rates[currency] || 16250;
  const converted = numIdr / rate;

  async function handleBuy(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", currency, amountIdr: numIdr }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menukar mata uang.");
        setLoading(false);
        return;
      }
      setLoading(false);
      onUpdated(data.wallet, `Berhasil tukar ke ${currency}`);
      setIdrAmount("");
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  async function handleSell(code: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sell", currency: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menjual valas.");
        setLoading(false);
        return;
      }
      setLoading(false);
      onUpdated(data.wallet, `Berhasil jual ${code} ke Rupiah`);
    } catch {
      setError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  const ownedList = Object.entries(fxBalances).filter(([, v]) => v > 0);

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <b className="text-base font-semibold">Tukar mata uang</b>
          <span className="w-11" />
        </div>

        <div className="flex-1 overflow-auto space-y-4 pt-1">
          <form onSubmit={handleBuy} className="space-y-3">
            <div className="bg-[var(--panel2)] rounded-[18px] p-4 flex items-center justify-between">
              <div>
                <small className="block text-xs text-[var(--mute)]">
                  Kamu kirim (Saldo {formatRp(balance)})
                </small>
                <span className="font-semibold text-sm">IDR</span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={numIdr ? numIdr.toLocaleString("id-ID") : ""}
                onChange={(e) => setIdrAmount(e.target.value.replace(/\D/g, "").slice(0, 9))}
                placeholder="0"
                className="bg-transparent border-0 text-right font-num text-2xl w-40 text-[var(--text)] focus:outline-none"
              />
            </div>

            <div className="bg-[var(--panel2)] rounded-[18px] p-4 flex items-center justify-between">
              <div>
                <small className="block text-xs text-[var(--mute)]">Penerima dapat</small>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="bg-transparent border-0 text-[var(--text)] font-semibold text-sm p-0 cursor-pointer"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[var(--panel)]">
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <strong className="font-num text-2xl font-normal">
                {converted.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </div>

            {error ? <p className="text-xs text-[var(--red)] m-0">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Tukar ke {currency}
            </button>
          </form>

          {ownedList.length > 0 ? (
            <div className="pt-3 border-t border-[var(--line)] divide-y divide-[var(--line)]">
              {ownedList.map(([code, val]) => (
                <div key={code} className="py-3 flex items-center justify-between">
                  <div>
                    <b className="block font-num text-sm">
                      {val.toFixed(2)} {code}
                    </b>
                    <small className="text-xs text-[var(--mute)] font-num">
                      ≈ {formatRp(val * (rates[code] || 0))}
                    </small>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSell(code)}
                    className="bg-[var(--panel2)] rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Jual ke IDR
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <p className="text-xs text-[var(--mute)] text-center m-0">Sumber kurs: {rateSource}</p>
        </div>
      </div>
    </div>
  );
}
