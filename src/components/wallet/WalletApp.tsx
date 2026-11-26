"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Lock,
  Monitor,
  Moon,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Unlock,
  User,
  Globe,
  Bell,
} from "lucide-react";
import { CURRENCIES, CurrencyCode, FALLBACK_RATES } from "@/lib/constants";
import { formatRp, formatShortDate, getInitials, txTypeLabel } from "@/lib/format";
import { ContactItem, TransactionItem, WalletData } from "@/types/wallet";
import { BrandMark } from "../BrandMark";
import { BurstCheckBadge, randomLoadingDelayMs } from "./BurstCheckBadge";
import { ReceiptModal } from "./ReceiptModal";
import { TransferModal } from "./TransferModal";
import { TopupWithdrawModal } from "./TopupWithdrawModal";
import { QrisModal } from "./QrisModal";
import { BillsModal } from "./BillsModal";
import { FxModal, SavingsModal, StakingModal } from "./SavingsStakingFxModals";
import { LogoutRow } from "./LogoutButton";

type TabKey = "Beranda" | "Kartu" | "Riwayat" | "Pengaturan";
type SettingsPanel = "profil" | "sandi" | "tema" | "bahasa" | "bantuan" | "pengingat" | "privasi";

export function WalletApp({
  initialData,
  viaClerk = false,
  clerkEnabled = false,
}: {
  initialData: WalletData;
  viaClerk?: boolean;
  clerkEnabled?: boolean;
}) {
  const [wallet, setWallet] = useState<WalletData>(initialData);
  const [tab, setTab] = useState<TabKey>("Beranda");
  const [settingsPanel, setSettingsPanel] = useState<SettingsPanel>("profil");
  const [mobileSettingsSub, setMobileSettingsSub] = useState<SettingsPanel | null>(null);

  // Balance card flip state (IDR <-> owned FX currencies, matching MEwalletin repo)
  const [cardPage, setCardPage] = useState(0);
  const [flipping, setFlipping] = useState(false);

  // Inline FX converter on Beranda (matching MEwalletin repo)
  const [fxInput, setFxInput] = useState("");
  const [fxTarget, setFxTarget] = useState<CurrencyCode>("USD");
  const [fxLoading, setFxLoading] = useState(false);

  const [showCardNumber, setShowCardNumber] = useState(false);
  const [toast, setToast] = useState("");
  const [activeReceipt, setActiveReceipt] = useState<{
    tx: TransactionItem;
    fresh: boolean;
    delayMs: number;
  } | null>(null);

  // Modals
  const [transferState, setTransferState] = useState<{ open: boolean; contact?: ContactItem | null }>({
    open: false,
    contact: null,
  });
  const [topupTab, setTopupTab] = useState<"topup" | "withdraw" | null>(null);
  const [qrisTab, setQrisTab] = useState<"pay" | "receive" | null>(null);
  const [billsOpen, setBillsOpen] = useState(false);
  const [savingsOpen, setSavingsOpen] = useState<{ open: boolean; goalId?: string | null }>({
    open: false,
  });
  const [stakingOpen, setStakingOpen] = useState<{ open: boolean; symbol?: string | null }>({
    open: false,
  });
  const [fxOpen, setFxOpen] = useState(false);
  const [txFeedback, setTxFeedback] = useState<{
    id: number;
    label: string;
    delayMs: number;
  } | null>(null);
  const txTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastTopTxIdRef = useRef<string | undefined>(initialData.transactions[0]?.id);

  // History filters
  const [histQuery, setHistQuery] = useState("");
  const [histFilter, setHistFilter] = useState<"all" | "in" | "out" | "qris" | "bill" | "internal">(
    "all"
  );

  // FX live rates
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [rateSource, setRateSource] = useState("kurs referensi");

  // Settings form state
  const [profName, setProfName] = useState(initialData.user.name);
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [curPin, setCurPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const isEn = wallet.user.lang === "en";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", wallet.user.theme || "dark");
    document.documentElement.lang = wallet.user.lang || "id";
  }, [wallet.user.theme, wallet.user.lang]);

  useEffect(() => {
    fetch("/api/wallet/fx")
      .then((r) => r.json())
      .then((d) => {
        if (d?.rates) setRates(d.rates);
        if (d?.source) setRateSource(d.source);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    lastTopTxIdRef.current = wallet.transactions[0]?.id;
  }, [wallet.transactions]);

  useEffect(() => {
    const timersBox = txTimersRef;
    return () => {
      for (const t of timersBox.current) clearTimeout(t);
    };
  }, []);

  const runTxFeedback = useCallback((label: string, onComplete?: () => void) => {
    for (const t of txTimersRef.current) clearTimeout(t);
    txTimersRef.current = [];
    const delayMs = randomLoadingDelayMs();
    setTxFeedback({ id: Date.now(), label, delayMs });

    const t = setTimeout(() => {
      setTxFeedback(null);
      onComplete?.();
    }, delayMs + 1150);

    txTimersRef.current.push(t);
  }, []);

  // Auto-sync saldo & mutasi masuk tiap 4 detik untuk demo multi-akun/perangkat
  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/wallet", { cache: "no-store" });
        if (!res.ok) return;
        const next: WalletData = await res.json();
        const prevTop = lastTopTxIdRef.current;
        const nextTop = next.transactions[0];
        setWallet(next);
        if (
          nextTop &&
          nextTop.id !== prevTop &&
          nextTop.amount > 0 &&
          (nextTop.type === "transfer_in" || nextTop.type === "qris_in")
        ) {
          lastTopTxIdRef.current = nextTop.id;
          runTxFeedback(`Dana masuk ${formatRp(nextTop.amount)} dari ${nextTop.counterparty}`);
        }
      } catch {
        // ignore transient network errors
      }
    }, 4000);
    return () => clearInterval(id);
  }, [runTxFeedback]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? "" : cur)), 2400);
  }

  function handleTxDone(nextWallet: WalletData, receipt: TransactionItem, msg?: string) {
    setWallet(nextWallet);
    setTransferState({ open: false, contact: null });
    setTopupTab(null);
    setQrisTab(null);
    setBillsOpen(false);
    const delayMs = randomLoadingDelayMs();
    setActiveReceipt({ tx: receipt, fresh: true, delayMs });
    if (msg) showToast(msg);
  }

  async function toggleFreeze() {
    try {
      const res = await fetch("/api/wallet/card", { method: "PATCH" });
      const data = await res.json();
      if (res.ok && data.wallet) {
        setWallet(data.wallet);
        showToast(data.wallet.user.frozen ? "Kartu dibekukan" : "Kartu aktif kembali");
      }
    } catch {
      showToast("Gagal memperbarui status kartu");
    }
  }

  async function saveSetting(payload: Record<string, unknown>, successMsg: string) {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/wallet/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan");
        setSavingSettings(false);
        return false;
      }
      setWallet(data.wallet);
      showToast(successMsg);
      setSavingSettings(false);
      return true;
    } catch {
      showToast("Koneksi bermasalah");
      setSavingSettings(false);
      return false;
    }
  }

  // Owned FX pages for card deck flip
  const ownedFxEntries = useMemo(
    () => Object.entries(wallet.fx).filter(([, amt]) => amt > 0),
    [wallet.fx]
  );
  const deckPages = useMemo(
    () => ["IDR", ...ownedFxEntries.map(([c]) => c)],
    [ownedFxEntries]
  );
  const safePageIdx = cardPage >= deckPages.length ? 0 : cardPage;
  const activeCurrency = deckPages[safePageIdx] || "IDR";
  const isForeignPage = activeCurrency !== "IDR";

  function flipDeck() {
    if (deckPages.length < 2) {
      showToast("Belum ada valuta asing. Tukar dulu di kartu Tukar mata uang.");
      return;
    }
    setFlipping(true);
    setTimeout(() => {
      setCardPage((p) => (p + 1) % deckPages.length);
    }, 220);
    setTimeout(() => setFlipping(false), 500);
  }

  async function handleInlineFxBuy() {
    const idrAmount = parseInt(fxInput.replace(/\D/g, ""), 10) || 0;
    if (idrAmount < 10000) {
      showToast("Minimal tukar Rp 10.000");
      return;
    }
    setFxLoading(true);
    try {
      const res = await fetch("/api/wallet/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", currency: fxTarget, amountIdr: idrAmount }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menukar mata uang");
        setFxLoading(false);
        return;
      }
      setWallet(data.wallet);
      setFxInput("");
      setFxLoading(false);
      runTxFeedback(`Berhasil tukar ke ${fxTarget}`);
    } catch {
      showToast("Koneksi bermasalah");
      setFxLoading(false);
    }
  }

  async function handleSellFx(code: string) {
    setFxLoading(true);
    try {
      const res = await fetch("/api/wallet/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sell", currency: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menjual valas");
        setFxLoading(false);
        return;
      }
      setWallet(data.wallet);
      setCardPage(0);
      setFxLoading(false);
      runTxFeedback(`Berhasil jual ${code} ke Rupiah`);
    } catch {
      showToast("Koneksi bermasalah");
      setFxLoading(false);
    }
  }

  // Greeting matching MEwalletin repo
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    const first = wallet.user.name.split(" ")[0];
    const part = h < 4 ? "malam" : h < 11 ? "pagi" : h < 15 ? "siang" : h < 18 ? "sore" : "malam";
    const title = isEn ? `Hi, ${first}` : `Selamat ${part}, ${first}`;
    const sub = wallet.user.frozen
      ? isEn
        ? "Your card is frozen."
        : "Kartu kamu sedang dibekukan."
      : isEn
      ? `Your balance is ${formatRp(wallet.user.balance)}.`
      : `Saldo kamu saat ini ${formatRp(wallet.user.balance)}.`;
    return { title, sub };
  }, [wallet.user.name, wallet.user.frozen, wallet.user.balance, isEn]);

  // Stats matching MEwalletin repo (7-day income bars + spending breakdown)
  const stats = useMemo(() => {
    const dayMs = 86400_000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.getTime();
    const dayNames = isEn
      ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      : ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

    const bars = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(todayStart - (6 - i) * dayMs);
      return {
        label: dayNames[d.getDay()],
        start: d.getTime(),
        end: d.getTime() + dayMs,
        val: 0,
      };
    });

    let incTotal = 0;
    let prevWeekInc = 0;
    let spTotal = 0;
    const byCounterparty: Record<string, number> = {};

    for (const tx of wallet.transactions) {
      if (tx.is_internal) continue;
      if (tx.amount > 0) {
        incTotal += tx.amount;
        const diffDays = Math.floor((todayStart + dayMs - tx.created_at) / dayMs);
        if (diffDays >= 0 && diffDays < 7) {
          const b = bars.find((x) => tx.created_at >= x.start && tx.created_at < x.end);
          if (b) b.val += tx.amount;
        } else if (diffDays >= 7 && diffDays < 14) {
          prevWeekInc += tx.amount;
        }
      } else {
        const abs = Math.abs(tx.amount);
        spTotal += abs;
        byCounterparty[tx.counterparty] = (byCounterparty[tx.counterparty] || 0) + abs;
      }
    }

    const weekIncome = bars.reduce((s, b) => s + b.val, 0);
    const maxBar = Math.max(1, ...bars.map((b) => b.val));
    const pctDelta = prevWeekInc ? Math.round(((weekIncome - prevWeekInc) / prevWeekInc) * 100) : null;

    const sorted = Object.entries(byCounterparty).sort((a, b) => b[1] - a[1]);
    const top3 = sorted.slice(0, 3);
    if (sorted.length > 3) {
      const rest = sorted.slice(3).reduce((s, x) => s + x[1], 0);
      top3.push([isEn ? "Other" : "Lainnya", rest]);
    }
    const barColors = ["var(--lime)", "#facc15", "var(--green)", "var(--mute)"];
    const spRatio = incTotal ? Math.round((spTotal / incTotal) * 100) : null;

    return { bars, weekIncome, maxBar, pctDelta, spTotal, top3, barColors, spRatio };
  }, [wallet.transactions, isEn]);

  const reminders = useMemo(() => {
    const list: { title: string; desc: string; go: () => void }[] = [];
    if (!wallet.user.balance) {
      list.push({
        title: isEn ? "No balance yet" : "Belum ada saldo",
        desc: isEn ? "Top up to start using your wallet." : "Top up untuk mulai memakai dompetmu.",
        go: () => setTopupTab("topup"),
      });
    }
    if (wallet.user.frozen) {
      list.push({
        title: isEn ? "Card is frozen" : "Kartu dibekukan",
        desc: isEn ? "Outgoing transactions are blocked." : "Transaksi keluar sedang diblokir.",
        go: () => setTab("Kartu"),
      });
    }
    if (!wallet.savings.length) {
      list.push({
        title: isEn ? "No savings goal yet" : "Belum ada target tabungan",
        desc: isEn
          ? "Create your first goal from the Savings card."
          : "Buat target pertamamu lewat kartu Tabungan.",
        go: () => setSavingsOpen({ open: true, goalId: null }),
      });
    }
    return list;
  }, [wallet.user.balance, wallet.user.frozen, wallet.savings.length, isEn]);

  const filteredHistoryTx = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return wallet.transactions.filter((tx) => {
      if (histFilter === "in" && (tx.amount <= 0 || tx.is_internal === 1)) return false;
      if (histFilter === "out" && (tx.amount >= 0 || tx.is_internal === 1)) return false;
      if (histFilter === "qris" && !tx.type.startsWith("qris")) return false;
      if (histFilter === "bill" && tx.type !== "bill") return false;
      if (histFilter === "internal" && tx.is_internal !== 1) return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.counterparty.toLowerCase().includes(q) ||
        tx.ref_code.toLowerCase().includes(q)
      );
    });
  }, [wallet.transactions, histQuery, histFilter]);

  const fxInputNum = parseInt(fxInput.replace(/\D/g, ""), 10) || 0;
  const fxRate = rates[fxTarget] || FALLBACK_RATES[fxTarget];
  const fxConverted = fxInputNum / fxRate;

  const navPrimary: { key: TabKey; label: string; Icon: typeof Home }[] = [
    { key: "Beranda", label: isEn ? "Home" : "Beranda", Icon: Home },
    { key: "Kartu", label: isEn ? "Cards" : "Kartu", Icon: CreditCard },
    { key: "Riwayat", label: isEn ? "History" : "Riwayat", Icon: BarChart3 },
  ];

  const activeSettingsDetail = (
    <div className="rounded-[26px] bg-[var(--panel)] p-6 space-y-4 h-full flex flex-col">
      <button
        type="button"
        onClick={() => setMobileSettingsSub(null)}
        className="lg:hidden w-10 h-10 rounded-full bg-[var(--panel2)] flex items-center justify-center cursor-pointer shrink-0"
        aria-label="Kembali"
      >
        ←
      </button>

      {settingsPanel === "profil" ? (
        <div className="space-y-4 flex-1 flex flex-col">
          <h3 className="text-lg font-semibold m-0">{isEn ? "Profile" : "Profil"}</h3>
          <label className="grid gap-1.5 text-sm text-[var(--mute)]">
            {isEn ? "Full name" : "Nama lengkap"}
            <input
              type="text"
              value={profName}
              onChange={(e) => setProfName(e.target.value)}
              className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3 text-[var(--text)]"
            />
          </label>
          <label className="grid gap-1.5 text-sm text-[var(--mute)]">
            {isEn ? "Email & Phone" : "Email & Nomor HP"}
            <input
              type="text"
              disabled
              value={`${wallet.user.email} · ${wallet.user.phone}`}
              className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3 text-[var(--mute)]"
            />
          </label>
          {wallet.user.birthDate ? (
            <label className="grid gap-1.5 text-sm text-[var(--mute)]">
              {isEn ? "Birth date & age" : "Tanggal lahir & usia"}
              <input
                type="text"
                disabled
                value={(() => {
                  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(wallet.user.birthDate || "");
                  if (!m) return wallet.user.birthDate || "";
                  const months = isEn
                    ? [
                        "January", "February", "March", "April", "May", "June",
                        "July", "August", "September", "October", "November", "December",
                      ]
                    : [
                        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
                        "Juli", "Agustus", "September", "Oktober", "November", "Desember",
                      ];
                  const y = Number(m[1]);
                  const mo = Number(m[2]);
                  const d = Number(m[3]);
                  const now = new Date();
                  let age = now.getFullYear() - y;
                  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) {
                    age -= 1;
                  }
                  return `${d} ${months[mo - 1] || m[2]} ${y} (${Math.max(0, age)} ${isEn ? "years" : "tahun"})`;
                })()}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-4 py-3 text-[var(--mute)]"
              />
            </label>
          ) : null}
          <button
            type="button"
            disabled={savingSettings}
            onClick={() =>
              saveSetting({ type: "profile", name: profName }, isEn ? "Name updated" : "Nama diperbarui")
            }
            className="bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3.5 px-6 w-full cursor-pointer mt-auto"
          >
            {isEn ? "Save name" : "Simpan nama"}
          </button>
        </div>
      ) : settingsPanel === "sandi" ? (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold m-0">
            {isEn ? "Password, PIN & card" : "Kata sandi, PIN & kartu"}
          </h3>
          <div className="space-y-3">
            <p className="text-xs text-[var(--mute)] m-0">
              {isEn ? "Change transaction PIN (6 digits)" : "Ubah PIN transaksi (6 digit)"}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={curPin}
                onChange={(e) => setCurPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={isEn ? "Current PIN" : "PIN sekarang"}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-3.5 py-3 text-sm font-num"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={isEn ? "New PIN" : "PIN baru"}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-3.5 py-3 text-sm font-num"
              />
            </div>
            <button
              type="button"
              disabled={savingSettings}
              onClick={async () => {
                const ok = await saveSetting(
                  { type: "pin", currentPin: curPin, newPin },
                  isEn ? "Transaction PIN updated" : "PIN transaksi diubah"
                );
                if (ok) {
                  setCurPin("");
                  setNewPin("");
                }
              }}
              className="bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3 px-5 w-full cursor-pointer text-sm"
            >
              {isEn ? "Update PIN" : "Ubah PIN transaksi"}
            </button>
          </div>

          <div className="pt-3 border-t border-[var(--line)] space-y-3">
            <p className="text-xs text-[var(--mute)] m-0">
              {isEn ? "Change account password" : "Ubah kata sandi akun"}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="password"
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder={isEn ? "Current password" : "Sandi sekarang"}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-3.5 py-3 text-sm"
              />
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder={isEn ? "New password (min 6)" : "Sandi baru (min 6)"}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-[14px] px-3.5 py-3 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={savingSettings}
              onClick={async () => {
                const ok = await saveSetting(
                  { type: "password", currentPassword: curPass, newPassword: newPass },
                  isEn ? "Password updated" : "Kata sandi diubah"
                );
                if (ok) {
                  setCurPass("");
                  setNewPass("");
                }
              }}
              className="w-full py-3 px-5 rounded-full border border-[var(--line)] text-sm font-medium cursor-pointer"
            >
              {isEn ? "Update password" : "Ubah kata sandi"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab("Kartu")}
            className="w-full py-3.5 px-4 rounded-full border border-[var(--line)] flex items-center justify-between text-sm cursor-pointer"
          >
            <span>{isEn ? "Freeze or unfreeze card" : "Bekukan atau aktifkan kartu"}</span>
            <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
          </button>
        </div>
      ) : settingsPanel === "tema" ? (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold m-0">{isEn ? "Theme" : "Tema"}</h3>
          <div className="inline-flex gap-1 bg-[var(--panel2)] rounded-full p-1.5">
            {[
              { id: "system", label: isEn ? "System" : "Sistem", Icon: Monitor },
              { id: "dark", label: isEn ? "Dark" : "Gelap", Icon: Moon },
              { id: "light", label: isEn ? "Light" : "Terang", Icon: Sun },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  saveSetting({ type: "prefs", theme: id }, `${isEn ? "Theme" : "Tema"}: ${label}`)
                }
                className={`px-4 py-2 rounded-full text-sm flex items-center gap-2 cursor-pointer ${
                  wallet.user.theme === id
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : settingsPanel === "bahasa" ? (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold m-0">{isEn ? "Language" : "Bahasa"}</h3>
          <div className="bg-[var(--panel2)] rounded-[18px] overflow-hidden divide-y divide-[var(--line)]">
            {[
              { id: "id", title: "Bahasa Indonesia", sub: "Indonesian" },
              { id: "en", title: "English", sub: isEn ? "English" : "Inggris" },
            ].map((lg) => (
              <button
                key={lg.id}
                type="button"
                onClick={() =>
                  saveSetting(
                    { type: "prefs", lang: lg.id },
                    lg.id === "en" ? "Language switched to English" : "Bahasa diubah ke Indonesia"
                  )
                }
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
              >
                <span>
                  <b className="block text-sm">{lg.title}</b>
                  <small className="text-xs text-[var(--mute)]">{lg.sub}</small>
                </span>
                {wallet.user.lang === lg.id ? (
                  <span className="text-[var(--lime)] font-bold">✓</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : settingsPanel === "bantuan" ? (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold m-0">{isEn ? "Help" : "Bantuan"}</h3>
          {(isEn
            ? [
                {
                  q: "Why was my transfer or bill payment declined?",
                  a: "Make sure your 6-digit PIN is valid, your balance is sufficient, and your card is not frozen in the Cards tab.",
                },
                {
                  q: "Do transfers to other users arrive immediately?",
                  a: "Yes. Transfers and QRIS between MEwalletin accounts are recorded in SQLite so sender and recipient balances update right away.",
                },
                {
                  q: "How do I switch currencies on the balance card?",
                  a: "Click the lime balance card to flip to your foreign currency balances after converting Rupiah.",
                },
              ]
            : [
                {
                  q: "Kenapa Kirim atau Bayar tagihan ditolak?",
                  a: "Pastikan PIN 6 digit benar, saldo mencukupi, dan kartu tidak dalam status dibekukan di menu Kartu.",
                },
                {
                  q: "Apakah transfer ke pengguna lain benar-benar masuk?",
                  a: "Ya. Transfer dan QRIS antar pengguna MEwalletin dicatat ke database SQLite di server sehingga saldo pengirim & penerima langsung terupdate.",
                },
                {
                  q: "Bagaimana mengganti mata uang di kartu saldo?",
                  a: "Klik kartu saldo berwarna hijau lime untuk membalik ke saldo valuta asing setelah kamu menukar Rupiah.",
                },
              ]
          ).map((item) => (
            <details key={item.q} className="bg-[var(--panel2)] rounded-[14px] p-4">
              <summary className="cursor-pointer font-semibold text-sm">{item.q}</summary>
              <p className="mt-2.5 mb-0 text-sm text-[var(--mute)]">{item.a}</p>
            </details>
          ))}
        </div>
      ) : settingsPanel === "pengingat" ? (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold m-0">{isEn ? "Reminders" : "Pengingat"}</h3>
          {reminders.length === 0 ? (
            <p className="text-sm text-[var(--mute)]">
              {isEn ? "All set. Nothing left to complete." : "Semua beres. Tidak ada yang perlu diselesaikan."}
            </p>
          ) : (
            <div className="space-y-2">
              {reminders.map((r) => (
                <button
                  key={r.title}
                  type="button"
                  onClick={r.go}
                  className="w-full text-left bg-[var(--panel2)] rounded-[16px] p-4 cursor-pointer"
                >
                  <b className="block text-sm">{r.title}</b>
                  <small className="text-xs text-[var(--mute)]">{r.desc}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold m-0">
            {isEn ? "How your data is stored" : "Cara datamu disimpan"}
          </h3>
          <p className="text-sm text-[var(--mute)] leading-relaxed m-0">
            {isEn ? (
              <>
                Your account, balance, transactions, and savings goals are stored in SQLite on the
                Next.js server. Passwords and 6-digit PINs are hashed with{" "}
                <span className="font-num">scrypt</span>, and login sessions use{" "}
                <span className="font-num">HttpOnly</span> cookies.
              </>
            ) : (
              <>
                Akun, saldo, mutasi, dan target tabungan disimpan di database SQLite di server Next.js.
                Kata sandi dan PIN 6 digit di-hash menggunakan <span className="font-num">scrypt</span>,
                dan sesi login dilindungi cookie <span className="font-num">HttpOnly</span>.
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] lg:grid lg:grid-cols-[112px_1fr]">
      {/* Desktop Floating Pill Nav (Exact layout from crownsakaaa/MEwalletin) */}
      <nav
        aria-label="Menu utama"
        className="hidden lg:flex flex-col items-center gap-3.5 py-6 sticky top-0 h-screen"
      >
        <button
          type="button"
          onClick={() => setTab("Beranda")}
          className="mb-2 cursor-pointer"
          aria-label="MEwalletin Beranda"
        >
          <BrandMark size={34} />
        </button>

        <div className="flex flex-col gap-1.5 bg-[var(--panel)] rounded-full p-1.5">
          {navPrimary.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-label={label}
              title={label}
              className={`w-14 h-14 rounded-full grid place-items-center cursor-pointer transition-colors ${
                tab === key
                  ? "bg-[var(--text)] text-[var(--bg)]"
                  : "bg-transparent text-[var(--mute)] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="w-[22px] h-[22px]" />
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5 bg-[var(--panel)] rounded-full p-1.5">
          <button
            type="button"
            onClick={() => {
              setTab("Pengaturan");
              setMobileSettingsSub(null);
            }}
            aria-label={isEn ? "Settings" : "Pengaturan"}
            title={isEn ? "Settings" : "Pengaturan"}
            className={`w-14 h-14 rounded-full grid place-items-center cursor-pointer transition-colors ${
              tab === "Pengaturan"
                ? "bg-[var(--text)] text-[var(--bg)]"
                : "bg-transparent text-[var(--mute)] hover:text-[var(--text)]"
            }`}
          >
            <SlidersHorizontal className="w-[22px] h-[22px]" />
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 pt-4 pb-28 lg:py-6 lg:pr-7 lg:pl-0">
        {/* Top Greeting Row (.top) */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold m-0 tracking-tight">{greeting.title}</h1>
            <p className="text-sm text-[var(--mute)] mt-0.5 mb-0">{greeting.sub}</p>
          </div>
          <button
            type="button"
            onClick={() => setTab("Pengaturan")}
            title={wallet.user.name}
            className="w-11 h-11 rounded-full bg-[var(--lime)] text-[var(--onlime)] grid place-items-center font-bold cursor-pointer shrink-0"
          >
            {getInitials(wallet.user.name).slice(0, 1)}
          </button>
        </div>

        {tab === "Beranda" ? (
          <div
            key="tab-beranda"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[340px_1fr_1fr] 2xl:grid-cols-[340px_1fr_1fr_360px] gap-4 items-stretch animate-step-in"
          >
            {/* 1. Balance Card + Deck + 4 Actions (.bal) */}
            <div
              className="md:col-span-2 lg:col-span-1 h-full flex flex-col justify-between select-none"
              style={{
                paddingTop: deckPages.length > 2 ? 22 : deckPages.length === 2 ? 12 : 0,
              }}
            >
              <div
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  flipDeck();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    flipDeck();
                  }
                }}
                className={`wc wc-circles cursor-pointer p-5 aspect-[1.65] flex flex-col ${
                  isForeignPage ? "wc-fgn" : ""
                } ${flipping ? "card-flip" : ""}`}
                style={{
                  boxShadow:
                    deckPages.length === 2
                      ? `0 -9px 0 -5px ${isForeignPage ? "#a9cf29" : "#2c352b"}`
                      : deckPages.length > 2
                      ? `0 -9px 0 -5px ${isForeignPage ? "#a9cf29" : "#2c352b"}, 0 -18px 0 -10px ${
                          isForeignPage ? "#a9cf29" : "#2c352b"
                        }`
                      : "none",
                }}
              >
                <button
                  type="button"
                  onClick={() => setTopupTab("topup")}
                  aria-label="Top up saldo"
                  className="absolute top-[18px] right-[18px] w-11 h-11 rounded-full bg-white text-[#111] grid place-items-center cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>

                <small className="mt-auto opacity-70 text-xs">
                  {isForeignPage
                    ? isEn
                      ? `${activeCurrency} Balance`
                      : `Saldo ${activeCurrency}`
                    : isEn
                    ? "Total balance"
                    : "Total saldo"}
                </small>

                <div className="font-num text-[34px] sm:text-[36px] leading-tight mt-0.5 mb-3">
                  {isForeignPage ? (
                    <>
                      <span className="opacity-50 mr-1.5">{activeCurrency}</span>
                      {(wallet.fx[activeCurrency] || 0).toLocaleString("id-ID", {
                        minimumFractionDigits: 2,
                      })}
                    </>
                  ) : (
                    <>
                      <span className="opacity-50 mr-1.5">Rp</span>
                      {wallet.user.balance.toLocaleString("id-ID")}
                    </>
                  )}
                </div>

                <div className="text-[13px] tracking-[0.08em] opacity-75 font-num">
                  {isForeignPage
                    ? `Setara ${formatRp((wallet.fx[activeCurrency] || 0) * (rates[activeCurrency] || 0))}`
                    : `•••• •••• •••• ${wallet.user.cardNumber.slice(-4)}`}
                </div>
                <div className="text-[12px] tracking-[0.08em] opacity-75 mt-0.5 uppercase">
                  {wallet.user.name}
                </div>
              </div>

              {/* Dots + Hint */}
              <div className="flex items-center justify-between gap-2.5 mt-2.5 text-xs text-[var(--mute)]">
                <span className="flex gap-1.5 items-center">
                  {deckPages.map((p, idx) => (
                    <i
                      key={p}
                      className={`h-1.5 rounded-full bg-current transition-all ${
                        idx === safePageIdx ? "w-4 opacity-100" : "w-1.5 opacity-35"
                      }`}
                    />
                  ))}
                </span>
                <span className="font-medium">
                  {isEn ? "Click card to switch currency" : "Klik kartu untuk ganti mata uang"}
                </span>
              </div>

              {isForeignPage ? (
                <div className="mt-3">
                  <button
                    type="button"
                    disabled={fxLoading}
                    onClick={() => handleSellFx(activeCurrency)}
                    className="w-full bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full py-3.5 cursor-pointer"
                  >
                    {fxLoading
                      ? isEn
                        ? "Processing..."
                        : "Memproses..."
                      : isEn
                      ? `Sell ${activeCurrency} to IDR`
                      : `Jual ${activeCurrency} ke Rupiah`}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2.5 mt-3">
                  <button
                    type="button"
                    onClick={() => setTransferState({ open: true, contact: null })}
                    className="bg-[var(--panel)] text-[var(--text)] hover:border-[var(--lime)] hover:-translate-y-0.5 active:scale-[0.97] border border-transparent rounded-[14px] py-3 px-1 text-[13px] grid gap-1 place-items-center cursor-pointer transition-all duration-150"
                  >
                    <ArrowUpRight className="w-5 h-5" />
                    <span>{isEn ? "Send" : "Kirim"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQrisTab(window.innerWidth < 768 ? "pay" : "receive")}
                    className="bg-[var(--panel)] text-[var(--text)] hover:border-[var(--lime)] hover:-translate-y-0.5 active:scale-[0.97] border border-transparent rounded-[14px] py-3 px-1 text-[13px] grid gap-1 place-items-center cursor-pointer transition-all duration-150"
                  >
                    <QrCode className="w-5 h-5 md:hidden" />
                    <ArrowDownLeft className="w-5 h-5 hidden md:block" />
                    <span className="md:hidden">QRIS</span>
                    <span className="hidden md:inline">{isEn ? "Request" : "Minta"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBillsOpen(true)}
                    className="bg-[var(--panel)] text-[var(--text)] hover:border-[var(--lime)] hover:-translate-y-0.5 active:scale-[0.97] border border-transparent rounded-[14px] py-3 px-1 text-[13px] grid gap-1 place-items-center cursor-pointer transition-all duration-150"
                  >
                    <Receipt className="w-5 h-5" />
                    <span>{isEn ? "Bills" : "Tagihan"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTopupTab("topup")}
                    className="bg-[var(--panel)] text-[var(--text)] hover:border-[var(--lime)] hover:-translate-y-0.5 active:scale-[0.97] border border-transparent rounded-[14px] py-3 px-1 text-[13px] grid gap-1 place-items-center cursor-pointer transition-all duration-150"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Top up</span>
                  </button>
                </div>
              )}
            </div>

            {/* 2. Pengeluaran Card (.spend) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full flex flex-col">
              <h3 className="m-0 mb-3 text-base font-semibold">
                {isEn ? "Spending" : "Pengeluaran"}
              </h3>
              <div className="font-num text-[30px] leading-tight">
                <span className="opacity-50 mr-1">Rp</span>
                {stats.spTotal.toLocaleString("id-ID")}
              </div>
              <p className="text-[var(--mute)] text-sm mt-0.5 mb-0">
                {stats.spTotal
                  ? stats.spRatio !== null
                    ? isEn
                      ? `${stats.spRatio}% of income`
                      : `${stats.spRatio}% dari pemasukan`
                    : isEn
                    ? "No income yet"
                    : "Belum ada pemasukan"
                  : isEn
                  ? "No spending yet"
                  : "Belum ada pengeluaran"}
              </p>

              {/* Horizontal Segmented Bar */}
              <div className="flex gap-0.5 h-2.5 my-4">
                {stats.top3.length === 0 ? (
                  <i className="flex-1 rounded-[3px] bg-[var(--panel2)]" />
                ) : (
                  stats.top3.map(([name, val], i) => (
                    <i
                      key={name}
                      className="rounded-[3px] min-w-[6px]"
                      style={{
                        flex: val,
                        backgroundColor: stats.barColors[i] || "var(--mute)",
                      }}
                    />
                  ))
                )}
              </div>

              {/* Legend */}
              <div className="grid gap-3 text-[13px] text-[var(--mute)] mt-auto">
                {(stats.top3.length > 0
                  ? stats.top3
                  : ([
                      [isEn ? "Transfers" : "Transfer", 0],
                      ["QRIS", 0],
                      [isEn ? "Bills" : "Tagihan", 0],
                      [isEn ? "Other" : "Lainnya", 0],
                    ] as [string, number][])
                ).map(([name, val], i) => (
                  <span key={name} className="flex items-center min-w-0">
                    <i
                      className="w-2 h-2 rounded-[2px] mr-2.5 shrink-0"
                      style={{
                        backgroundColor:
                          stats.top3.length > 0
                            ? stats.barColors[i] || "var(--mute)"
                            : "var(--line)",
                      }}
                    />
                    <span className="truncate">{name}</span>
                    <em className="ml-auto pl-2 not-italic text-[var(--text)] font-num">
                      {formatRp(val)}
                    </em>
                    <small className="w-9 text-right text-[var(--mute)] font-num">
                      {stats.spTotal ? Math.round((val / stats.spTotal) * 100) : 0}%
                    </small>
                  </span>
                ))}
              </div>
            </div>

            {/* 3. Tukar Mata Uang Card (.fx) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="m-0 text-base font-semibold">
                  {isEn ? "Currency exchange" : "Tukar mata uang"}
                </h3>
                <button
                  type="button"
                  onClick={() => setFxOpen(true)}
                  className="text-xs text-[var(--lime)] cursor-pointer"
                >
                  {isEn ? "Details" : "Detail"}
                </button>
              </div>

              <div className="bg-[var(--panel2)] rounded-[20px] px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="shrink-0">
                  <small className="block text-xs text-[var(--mute)]">
                    {isEn ? "You send" : "Kamu kirim"}
                  </small>
                  <span className="font-semibold text-sm">IDR</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={fxInputNum ? fxInputNum.toLocaleString("id-ID") : ""}
                  onChange={(e) => setFxInput(e.target.value.replace(/\D/g, "").slice(0, 9))}
                  placeholder="0"
                  aria-label={isEn ? "Amount in Rupiah" : "Jumlah dalam rupiah"}
                  className="bg-transparent border-0 text-right font-num text-[22px] w-full min-w-0 p-0 text-[var(--text)] focus:outline-none"
                />
              </div>

              <div className="bg-[var(--panel2)] rounded-[20px] px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="shrink-0">
                  <small className="block text-xs text-[var(--mute)]">
                    {isEn ? "Recipient gets" : "Penerima dapat"}
                  </small>
                  <select
                    value={fxTarget}
                    onChange={(e) => setFxTarget(e.target.value as CurrencyCode)}
                    aria-label={isEn ? "Select target currency" : "Pilih mata uang tujuan"}
                    className="bg-transparent border-0 text-[var(--text)] font-semibold text-sm p-0 cursor-pointer"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[var(--panel)]">
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <strong className="font-num text-[22px] font-normal">
                  {fxConverted.toLocaleString("id-ID", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>

              <button
                type="button"
                disabled={fxLoading}
                onClick={handleInlineFxBuy}
                className="bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full py-3.5 cursor-pointer disabled:opacity-60"
              >
                {fxLoading
                  ? isEn
                    ? "Processing..."
                    : "Memproses..."
                  : isEn
                  ? "Convert now"
                  : "Tukar sekarang"}
              </button>

              <p className="text-[var(--mute)] text-xs text-center m-0">
                1 {fxTarget} ≈ {formatRp(fxRate)}, {rateSource}
              </p>
              <p className="text-[var(--mute)] text-xs text-center m-0">
                {ownedFxEntries.length > 0
                  ? `${isEn ? "FX balance" : "Saldo valuta"}: ${ownedFxEntries
                      .map(([c, v]) => `${c} ${v.toLocaleString("id-ID", { minimumFractionDigits: 2 })}`)
                      .join(", ")}`
                  : isEn
                  ? "No foreign currency balance yet"
                  : "Belum ada saldo valuta asing"}
              </p>
            </div>

            {/* 4. Transaksi Terbaru (.tx) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full flex flex-col md:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="m-0 text-base font-semibold">
                  {isEn ? "Recent transactions" : "Transaksi terbaru"}
                </h3>
                <button
                  type="button"
                  onClick={() => setTab("Riwayat")}
                  className="text-xs text-[var(--lime)] cursor-pointer"
                >
                  {isEn ? "See all" : "Semua"}
                </button>
              </div>
              <ul className="list-none m-0 p-0 grid gap-1">
                {wallet.transactions.slice(0, 4).map((tx) => (
                  <li key={tx.id} className="border-b border-[var(--line)] last:border-0">
                    <button
                      type="button"
                      onClick={() => setActiveReceipt({ tx, fresh: false, delayMs: 0 })}
                      className="w-full py-2.5 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="w-[42px] h-[42px] rounded-full bg-[var(--panel2)] grid place-items-center font-semibold text-sm text-[var(--lime)] shrink-0">
                        {getInitials(tx.counterparty)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <b className="block text-sm font-medium truncate">{tx.title}</b>
                        <small className="block text-xs text-[var(--mute)]">
                          {formatShortDate(tx.created_at, wallet.user.lang)}
                        </small>
                      </span>
                      <b
                        className={`font-num text-sm font-normal shrink-0 ${
                          tx.amount >= 0 ? "text-[var(--lime)]" : "text-[var(--red)]"
                        }`}
                      >
                        {formatRp(tx.amount, true)}
                      </b>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* 5. Pemasukan 7 Hari (.inc) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full lg:col-span-2 2xl:col-span-2 flex flex-col">
              <h3 className="m-0 mb-3 text-base font-semibold">
                {isEn ? "Income" : "Pemasukan"}
              </h3>
              <div className="flex items-center gap-2.5">
                <strong className="font-num text-[30px] font-normal">
                  <span className="opacity-50 mr-1">Rp</span>
                  {stats.weekIncome.toLocaleString("id-ID")}
                </strong>
                {stats.pctDelta !== null ? (
                  <span className="bg-[#facc15] text-[#111] text-xs font-semibold px-2 py-0.5 rounded-[8px]">
                    {stats.pctDelta > 0 ? "+" : ""}
                    {stats.pctDelta}%
                  </span>
                ) : null}
              </div>
              <p className="text-[var(--mute)] text-sm mt-0.5 mb-3.5">
                {isEn
                  ? `Last 7 days, avg ${formatRp(Math.round(stats.weekIncome / 7))} / day`
                  : `7 hari terakhir, rata-rata ${formatRp(Math.round(stats.weekIncome / 7))} per hari`}
              </p>

              <div className="flex-1 flex items-stretch gap-2.5 min-h-[140px] border-b border-[var(--line)]">
                {stats.bars.map((b, i) => {
                  const pct = b.val ? Math.max(8, Math.round((b.val / stats.maxBar) * 100)) : 0;
                  return (
                    <span
                      key={i}
                      className="flex-1 flex items-end justify-center"
                      title={`${b.label}: ${formatRp(b.val)}`}
                    >
                      <i
                        className={`block w-full max-w-[22px] ${
                          b.val
                            ? `bg-[var(--lime)] rounded-t-[3px] animate-bar-grow ${
                                i === stats.bars.length - 1 ? "opacity-100" : "opacity-40"
                              }`
                            : "h-[2px] bg-[var(--line)]"
                        }`}
                        style={
                          b.val
                            ? { height: `${pct}%`, animationDelay: `${i * 45}ms` }
                            : undefined
                        }
                      />
                    </span>
                  );
                })}
              </div>
              <div className="flex gap-2.5 mt-1.5 text-xs text-[var(--mute)]">
                {stats.bars.map((b, i) => (
                  <span key={i} className="flex-1 text-center">
                    {b.label}
                  </span>
                ))}
              </div>
            </div>

            {/* 6. Tabungan Card (.sv) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full flex flex-col gap-3">
              <h3 className="m-0 text-base font-semibold">{isEn ? "Savings" : "Tabungan"}</h3>
              <ul
                className={`list-none m-0 p-0 flex-1 divide-y divide-[var(--line)] ${
                  wallet.savings.length === 0 ? "flex flex-col justify-center" : ""
                }`}
              >
                {wallet.savings.length === 0 ? (
                  <li className="text-sm text-[var(--mute)] py-4 text-center">
                    {isEn
                      ? "No goals yet. Create your first savings goal."
                      : "Belum ada target. Buat tabungan pertamamu."}
                  </li>
                ) : (
                  wallet.savings.slice(0, 3).map((g) => {
                    const pct = g.target_amount
                      ? Math.min(100, Math.round((g.current_amount / g.target_amount) * 100))
                      : 0;
                    return (
                      <li key={g.id}>
                        <button
                          type="button"
                          onClick={() => setSavingsOpen({ open: true, goalId: g.id })}
                          className="w-full text-left py-3 grid gap-2 cursor-pointer"
                        >
                          <span className="flex justify-between items-baseline text-sm">
                            <b>{g.name}</b>
                            <small className="text-[var(--mute)] font-num">{pct}%</small>
                          </span>
                          <small className="text-xs text-[var(--mute)] font-num">
                            {formatRp(g.current_amount)} {isEn ? "of" : "dari"}{" "}
                            {formatRp(g.target_amount)}
                          </small>
                          <span className="block h-1.5 rounded-full bg-[var(--panel2)] overflow-hidden">
                            <i className="block h-full rounded-full bg-[var(--lime)]" style={{ width: `${pct}%` }} />
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
              <button
                type="button"
                onClick={() => setSavingsOpen({ open: true, goalId: null })}
                className="w-full mt-auto pt-0 bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full py-3.5 cursor-pointer"
              >
                {isEn ? "Manage savings" : "Kelola tabungan"}
              </button>
            </div>

            {/* 7. Staking Kripto Card (.stk) */}
            <div className="bg-[var(--panel)] rounded-[28px] p-5 h-full flex flex-col gap-3 lg:col-span-2 2xl:col-span-1">
              <h3 className="m-0 text-base font-semibold">
                {isEn ? "Crypto staking" : "Staking kripto"}
              </h3>
              <ul className="list-none m-0 p-0 divide-y divide-[var(--line)]">
                {wallet.staking.slice(0, 3).map((p) => (
                  <li key={p.symbol}>
                    <button
                      type="button"
                      onClick={() => setStakingOpen({ open: true, symbol: p.symbol })}
                      className="w-full py-3 flex items-center gap-3 text-left cursor-pointer"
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
                          {p.total > 0
                            ? `${formatRp(p.total)} ${isEn ? "staked" : "di-stake"}`
                            : isEn
                            ? "per year"
                            : "per tahun"}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setStakingOpen({ open: true, symbol: null })}
                className="w-full mt-auto bg-[var(--text)] text-[var(--bg)] font-semibold rounded-full py-3.5 cursor-pointer"
              >
                {isEn ? "View all pools" : "Lihat semua pool"}
              </button>
            </div>
          </div>
        ) : tab === "Kartu" ? (
          <div className="grid gap-4 max-w-[420px]">
            <div
              className="wc wc-circles aspect-[1.6] p-6 flex flex-col justify-between transition-opacity"
              style={{ opacity: wallet.user.frozen ? 0.55 : 1 }}
            >
              <small className="self-end bg-[#0b1405]/15 px-3 py-1 rounded-full text-xs font-medium">
                {wallet.user.frozen ? (isEn ? "Frozen" : "Dibekukan") : isEn ? "Active" : "Aktif"}
              </small>
              <strong className="mt-auto text-lg tracking-[0.1em] font-medium font-num">
                {showCardNumber
                  ? wallet.user.cardNumber
                  : `•••• •••• •••• ${wallet.user.cardNumber.slice(-4)}`}
              </strong>
              <div className="flex items-center justify-between text-xs tracking-[0.08em] opacity-80 mt-1.5">
                <span>{wallet.user.name.toUpperCase()}</span>
                <span className="font-num">
                  {wallet.user.cardExpiry} · {isEn ? "Code" : "Kode"}{" "}
                  {showCardNumber ? wallet.user.securityCode : "•••"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setShowCardNumber((v) => !v)}
                className="bg-[var(--panel)] text-[var(--text)] rounded-[14px] py-3 px-2 text-xs grid gap-1 place-items-center cursor-pointer"
              >
                {showCardNumber ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                <span>
                  {showCardNumber ? (isEn ? "Hide" : "Sembunyikan") : isEn ? "Show" : "Lihat nomor"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(wallet.user.cardNumber)
                    .then(() => showToast(isEn ? "Card number copied" : "Nomor kartu disalin"));
                }}
                className="bg-[var(--panel)] text-[var(--text)] rounded-[14px] py-3 px-2 text-xs grid gap-1 place-items-center cursor-pointer"
              >
                <Copy className="w-5 h-5" />
                <span>{isEn ? "Copy" : "Salin nomor"}</span>
              </button>
              <button
                type="button"
                onClick={toggleFreeze}
                className="bg-[var(--panel)] text-[var(--text)] rounded-[14px] py-3 px-2 text-xs grid gap-1 place-items-center cursor-pointer"
              >
                {wallet.user.frozen ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                <span>
                  {wallet.user.frozen ? (isEn ? "Unfreeze" : "Aktifkan") : isEn ? "Freeze" : "Bekukan"}
                </span>
              </button>
            </div>

            <p className="text-sm text-[var(--mute)] leading-relaxed m-0">
              {wallet.user.frozen
                ? isEn
                  ? "Card is frozen. Transfers, bills, exchange, savings, and staking are paused until you unfreeze it. Top up and incoming transfers still work."
                  : "Kartu dibekukan. Kirim, tagihan, tukar mata uang, tabung, dan staking diblokir sampai kamu mengaktifkannya. Top up dan menerima uang tetap bisa."
                : isEn
                ? "Freeze your card if it is lost or to pause outgoing transactions. You can also withdraw to a bank account or show your receive QR."
                : "Bekukan kartu kalau hilang atau kamu ingin menahan semua transaksi keluar. Kamu juga bisa menarik dana ke rekening bank atau menampilkan QR terima dana."}
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setQrisTab("receive")}
                className="flex-1 bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3 text-sm cursor-pointer"
              >
                {isEn ? "Receive QR" : "QR Terima Dana"}
              </button>
              <button
                type="button"
                onClick={() => setTopupTab("withdraw")}
                className="flex-1 bg-[var(--panel)] text-[var(--text)] border border-[var(--line)] font-semibold rounded-full py-3 text-sm cursor-pointer"
              >
                {isEn ? "Withdraw" : "Tarik Dana"}
              </button>
            </div>
          </div>
        ) : tab === "Riwayat" ? (
          <div className="bg-[var(--panel)] rounded-[28px] p-6 max-w-[720px] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="m-0 text-base font-semibold">
                {isEn ? "All transactions" : "Semua transaksi"}
              </h3>
              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={histQuery}
                  onChange={(e) => setHistQuery(e.target.value)}
                  placeholder={isEn ? "Search name or MEW-..." : "Cari nama atau MEW-..."}
                  className="w-full bg-[var(--panel2)] border border-[var(--line)] rounded-full pl-9 pr-4 py-2 text-xs text-[var(--text)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: isEn ? "All" : "Semua" },
                { id: "in", label: isEn ? "In" : "Masuk" },
                { id: "out", label: isEn ? "Out" : "Keluar" },
                { id: "qris", label: "QRIS" },
                { id: "bill", label: isEn ? "Bills" : "Tagihan" },
                { id: "internal", label: isEn ? "Savings / FX" : "Tabungan / Valas" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistFilter(f.id as typeof histFilter)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                    histFilter === f.id
                      ? "bg-[var(--lime)] text-[var(--onlime)] font-semibold"
                      : "bg-[var(--panel2)] text-[var(--mute)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <ul className="list-none m-0 p-0 divide-y divide-[var(--line)]">
              {filteredHistoryTx.length === 0 ? (
                <li className="py-8 text-center text-sm text-[var(--mute)]">
                  {isEn ? "No matching transactions." : "Tidak ada transaksi yang cocok."}
                </li>
              ) : (
                filteredHistoryTx.map((tx) => (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => setActiveReceipt({ tx, fresh: false, delayMs: 0 })}
                      className="w-full py-3 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="w-[42px] h-[42px] rounded-full bg-[var(--panel2)] grid place-items-center font-semibold text-sm text-[var(--lime)] shrink-0">
                        {getInitials(tx.counterparty)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <b className="block text-sm font-medium truncate">{tx.title}</b>
                        <small className="block text-xs text-[var(--mute)]">
                          {txTypeLabel(tx.type, wallet.user.lang)} ·{" "}
                          {formatShortDate(tx.created_at, wallet.user.lang)} · {tx.ref_code}
                        </small>
                      </span>
                      <b
                        className={`font-num text-sm font-normal shrink-0 ${
                          tx.amount >= 0 ? "text-[var(--lime)]" : "text-[var(--red)]"
                        }`}
                      >
                        {formatRp(tx.amount, true)}
                      </b>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : (
          /* Pengaturan */
          <div className="space-y-4">
            <h2 className={`text-[26px] font-bold m-0 ${mobileSettingsSub ? "hidden lg:block" : ""}`}>
              {isEn ? "Settings & security" : "Pengaturan & keamanan"}
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] xl:grid-cols-[340px_1fr_320px] gap-4 items-stretch">
              <div className={`flex flex-col gap-3.5 ${mobileSettingsSub ? "hidden lg:flex" : "flex"}`}>
                <div className="bg-[var(--panel)] rounded-[24px] p-4.5 flex items-center gap-3.5">
                  <span className="w-11 h-11 rounded-full bg-[var(--lime)] text-[var(--onlime)] grid place-items-center font-bold shrink-0">
                    {getInitials(wallet.user.name)}
                  </span>
                  <span className="min-w-0">
                    <b className="block text-base truncate">{wallet.user.name}</b>
                    <small className="block text-xs text-[var(--mute)] truncate">
                      {wallet.user.email} · {wallet.user.phone}
                    </small>
                  </span>
                </div>

                <div className="bg-[var(--panel)] rounded-[24px] overflow-hidden divide-y divide-[var(--line)] flex-1">
                  {[
                    {
                      id: "profil",
                      title: isEn ? "Profile" : "Profil",
                      sub: isEn ? "Edit your name and view account details." : "Ubah nama dan lihat info akunmu.",
                      Icon: User,
                    },
                    {
                      id: "sandi",
                      title: isEn ? "Password, PIN & card" : "Kata sandi, PIN & kartu",
                      sub: isEn
                        ? "Change password, 6-digit PIN, or freeze card."
                        : "Ganti kata sandi, PIN 6 digit, atau bekukan kartu.",
                      Icon: Lock,
                    },
                    {
                      id: "tema",
                      title: isEn ? "Theme" : "Tema",
                      sub: isEn ? "Dark, light, or match system." : "Gelap, terang, atau ikuti sistem.",
                      Icon: Sun,
                    },
                    {
                      id: "bahasa",
                      title: isEn ? "Language" : "Bahasa",
                      sub: isEn ? "Change app language." : "Ganti bahasa aplikasi.",
                      Icon: Globe,
                    },
                    {
                      id: "bantuan",
                      title: isEn ? "Help" : "Bantuan",
                      sub: isEn
                        ? "Answers about balance, cards, and bills."
                        : "Jawaban soal saldo, kartu, dan tagihan.",
                      Icon: HelpCircle,
                    },
                    {
                      id: "pengingat",
                      title: isEn ? "Reminders" : "Pengingat",
                      sub: isEn
                        ? "Check items left to complete."
                        : "Cek hal yang masih perlu diselesaikan.",
                      Icon: Bell,
                      badge: reminders.length,
                    },
                  ].map(({ id, title, sub, Icon, badge }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setSettingsPanel(id as SettingsPanel);
                        setMobileSettingsSub(id as SettingsPanel);
                      }}
                      className={`w-full px-5 py-4 flex items-center gap-4 text-left cursor-pointer ${
                        settingsPanel === id ? "lg:bg-[var(--panel2)]" : ""
                      }`}
                    >
                      <Icon className="w-5 h-5 text-[var(--mute)] shrink-0" />
                      <span className="flex-1 min-w-0">
                        <b className="text-[15px] font-medium flex items-center gap-2">
                          {title}
                          {badge ? (
                            <span className="bg-[var(--green)] text-white text-[11px] font-semibold rounded-full px-2 py-0.5">
                              {badge}
                            </span>
                          ) : null}
                        </b>
                        <small className="block text-xs text-[var(--mute)]">{sub}</small>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--mute)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              <div
                key={settingsPanel}
                className={`${mobileSettingsSub ? "block h-full" : "hidden lg:block h-full"} animate-step-in`}
              >
                {activeSettingsDetail}
              </div>

              <div
                className={`flex flex-col gap-3.5 lg:col-span-2 xl:col-span-1 ${
                  mobileSettingsSub ? "hidden lg:flex" : "flex"
                }`}
              >
                <div className="bg-[var(--panel)] rounded-[24px] p-5 space-y-3">
                  <b className="text-sm block">
                    {isEn ? "Status summary" : "Ringkasan status"}
                  </b>
                  <div className="divide-y divide-[var(--line)] text-xs">
                    <div className="py-2.5 flex justify-between gap-2">
                      <span className="text-[var(--mute)]">
                        {isEn ? "Virtual card" : "Kartu virtual"}
                      </span>
                      <b className={wallet.user.frozen ? "text-[var(--red)]" : "text-[var(--lime)]"}>
                        {wallet.user.frozen
                          ? isEn
                            ? "Frozen"
                            : "Dibekukan"
                          : isEn
                          ? "Active"
                          : "Aktif"}
                      </b>
                    </div>
                    <div className="py-2.5 flex justify-between gap-2">
                      <span className="text-[var(--mute)]">
                        {isEn ? "Theme" : "Tema tampilan"}
                      </span>
                      <span className="capitalize font-medium">
                        {wallet.user.theme === "light"
                          ? isEn
                            ? "Light"
                            : "Terang"
                          : wallet.user.theme === "dark"
                          ? isEn
                            ? "Dark"
                            : "Gelap"
                          : isEn
                          ? "System"
                          : "Sistem"}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between gap-2">
                      <span className="text-[var(--mute)]">{isEn ? "Language" : "Bahasa"}</span>
                      <span className="font-medium">
                        {wallet.user.lang === "en" ? "English" : "Indonesia"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--panel)] rounded-[24px] p-5 space-y-2.5">
                  <b className="text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--lime)]" />
                    {isEn ? "Your account data" : "Data akunmu"}
                  </b>
                  <p className="text-xs text-[var(--mute)] m-0 leading-relaxed">
                    {isEn
                      ? "Your account, balance, and transactions are stored in SQLite on the server with scrypt hashing."
                      : "Akun, saldo, dan mutasi disimpan di database server SQLite dengan hash scrypt."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsPanel("privasi");
                      setMobileSettingsSub("privasi");
                    }}
                    className="w-full py-3 px-4 rounded-full border border-[var(--line)] flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span>
                      {isEn ? "View how your data is stored" : "Cek cara datamu disimpan"}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--mute)]" />
                  </button>
                </div>

                <div className="bg-[var(--panel)] rounded-[24px] overflow-hidden mt-auto">
                  <LogoutRow viaClerk={viaClerk} clerkEnabled={clerkEnabled} isEn={isEn} />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Nav (Matching crownsakaaa/MEwalletin) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-[var(--panel)] rounded-t-[24px] p-2 flex justify-around"
      >
        {[
          ...navPrimary,
          { key: "Pengaturan" as TabKey, label: "Pengaturan", Icon: Settings },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              if (key === "Pengaturan") setMobileSettingsSub(null);
            }}
            aria-label={label}
            className={`flex-1 h-[52px] rounded-[18px] grid place-items-center cursor-pointer ${
              tab === key ? "bg-[var(--lime)] text-[var(--onlime)]" : "text-[var(--mute)]"
            }`}
          >
            <Icon className="w-5 h-5" />
          </button>
        ))}
      </nav>

      {/* Toast */}
      {toast ? (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-8 z-50 bg-[var(--text)] text-[var(--bg)] px-5 py-3 rounded-full text-sm font-medium animate-modal-pop"
        >
          {toast}
        </div>
      ) : null}

      {/* Modals */}
      {transferState.open ? (
        <TransferModal
          open={transferState.open}
          balance={wallet.user.balance}
          contacts={wallet.contacts}
          initialRecipient={transferState.contact}
          onClose={() => setTransferState({ open: false, contact: null })}
          onSuccess={(w, r) => handleTxDone(w, r, "Transfer berhasil")}
        />
      ) : null}

      {topupTab !== null ? (
        <TopupWithdrawModal
          open={topupTab !== null}
          initialTab={topupTab}
          balance={wallet.user.balance}
          userPhone={wallet.user.phone}
          userName={wallet.user.name}
          onClose={() => setTopupTab(null)}
          onSuccess={(w, r) => handleTxDone(w, r, "Transaksi berhasil")}
        />
      ) : null}

      {qrisTab !== null ? (
        <QrisModal
          open={qrisTab !== null}
          initialTab={qrisTab}
          user={wallet.user}
          onClose={() => setQrisTab(null)}
          onSuccess={(w, r) => handleTxDone(w, r, "Pembayaran QRIS berhasil")}
          onToast={showToast}
        />
      ) : null}

      {billsOpen ? (
        <BillsModal
          open={billsOpen}
          balance={wallet.user.balance}
          onClose={() => setBillsOpen(false)}
          onSuccess={(w, r) => handleTxDone(w, r, "Pembayaran tagihan berhasil")}
        />
      ) : null}

      {savingsOpen.open ? (
        <SavingsModal
          open={savingsOpen.open}
          balance={wallet.user.balance}
          goals={wallet.savings}
          initialGoalId={savingsOpen.goalId}
          onClose={() => setSavingsOpen({ open: false })}
          onUpdated={(w, m) => {
            setWallet(w);
            setSavingsOpen({ open: false });
            runTxFeedback(m);
          }}
        />
      ) : null}

      {stakingOpen.open ? (
        <StakingModal
          open={stakingOpen.open}
          balance={wallet.user.balance}
          pools={wallet.staking}
          initialSymbol={stakingOpen.symbol}
          onClose={() => setStakingOpen({ open: false })}
          onUpdated={(w, m) => {
            setWallet(w);
            setStakingOpen({ open: false });
            runTxFeedback(m);
          }}
        />
      ) : null}

      {fxOpen ? (
        <FxModal
          open={fxOpen}
          balance={wallet.user.balance}
          fxBalances={wallet.fx}
          rates={rates}
          rateSource={rateSource}
          onClose={() => setFxOpen(false)}
          onUpdated={(w, m) => {
            setWallet(w);
            setFxOpen(false);
            runTxFeedback(m);
          }}
        />
      ) : null}

      <ReceiptModal
        tx={activeReceipt?.tx ?? null}
        fresh={activeReceipt?.fresh ?? false}
        delayMs={activeReceipt?.delayMs ?? 3500}
        onClose={() => setActiveReceipt(null)}
        onToast={showToast}
      />

      {/* Transaction Loading -> Burst Checkmark Feedback Overlay (Savings/Staking/FX/Incoming) */}
      {txFeedback ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm grid place-items-center p-4"
        >
          <div className="w-[min(320px,100%)] rounded-[28px] bg-[var(--panel)] border border-[var(--line)] px-6 py-8 flex flex-col items-center gap-4 text-center animate-modal-pop overflow-visible">
            <BurstCheckBadge key={txFeedback.id} animate delayMs={txFeedback.delayMs} />
            <p className="text-sm font-medium text-[var(--text)] mt-1 mb-0">{txFeedback.label}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
