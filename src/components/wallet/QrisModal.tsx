"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { Camera, Download, QrCode, Upload, X, Store } from "lucide-react";
import { DEMO_QR_MERCHANTS } from "@/lib/constants";
import { TransactionItem, WalletData, WalletUser } from "@/types/wallet";
import { formatRp } from "@/lib/format";
import { PinModal } from "./PinModal";

interface QrisModalProps {
  open: boolean;
  initialTab?: "pay" | "receive";
  user: WalletUser;
  onClose: () => void;
  onSuccess: (wallet: WalletData, receipt: TransactionItem) => void;
  onToast: (msg: string) => void;
}

export function QrisModal({
  open,
  initialTab = "pay",
  user,
  onClose,
  onSuccess,
  onToast,
}: QrisModalProps) {
  const [tab, setTab] = useState<"pay" | "receive">(initialTab);
  const [myQrUrl, setMyQrUrl] = useState("");
  const [qrPayload, setQrPayload] = useState("");
  const [parsedTarget, setParsedTarget] = useState<{ label: string; sub: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState("");
  const [loading, setLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    QRCode.toDataURL(`MEW:USER:${user.email}`, {
      width: 320,
      margin: 2,
      color: { dark: "#0a0d14", light: "#ffffff" },
    })
      .then(setMyQrUrl)
      .catch(() => {});

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [user.email]);

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }

  function applyDecodedPayload(raw: string) {
    const val = raw.trim();
    setQrPayload(val);
    setError("");
    if (val.startsWith("MEW:USER:")) {
      const parts = val.split(":");
      const email = parts[2] || "";
      setParsedTarget({ label: "Transfer QRIS Sesama MEwalletin", sub: email });
      if (parts[3] && /^\d+$/.test(parts[3])) setAmount(parts[3]);
    } else if (val.startsWith("MEW:MERCHANT:")) {
      const parts = val.split(":");
      setParsedTarget({
        label: parts[2] || "Merchant QRIS",
        sub: parts[3] || "Indonesia",
      });
      if (parts[4] && /^\d+$/.test(parts[4])) setAmount(parts[4]);
    } else if (val.startsWith("mewalletin:")) {
      setParsedTarget({
        label: "Transfer QRIS Sesama MEwalletin",
        sub: val.replace("mewalletin:", ""),
      });
    } else {
      setParsedTarget({ label: "Merchant QRIS", sub: val.slice(0, 48) });
    }
  }

  async function startCamera() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrame();
        }
      }, 100);
    } catch {
      setError("Kamera tidak tersedia atau izin ditolak. Gunakan unggah gambar QR atau pilih merchant.");
    }
  }

  function scanFrame() {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code?.data) {
          stopCamera();
          applyDecodedPayload(code.data);
          onToast("Kode QR berhasil dipindai");
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }

  function handleUploadQr(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(data.data, data.width, data.height);
      if (!decoded?.data) {
        setError("Gambar tidak berisi kode QR yang terbaca.");
      } else {
        applyDecodedPayload(decoded.data);
        onToast("QR dari gambar berhasil dibaca");
      }
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
    e.target.value = "";
  }

  if (!open) return null;

  const numAmount = parseInt(amount.replace(/\D/g, ""), 10) || 0;

  function validatePay(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!qrPayload.trim()) {
      setError("Pindai, unggah gambar QR, atau pilih merchant demo dulu.");
      return;
    }
    if (numAmount < 1000) {
      setError("Minimal pembayaran QRIS Rp 1.000.");
      return;
    }
    if (numAmount > user.balance) {
      setError("Saldo tidak cukup.");
      return;
    }
    setPinError("");
    setPinOpen(true);
  }

  async function submitQris(pin: string) {
    setLoading(true);
    setPinError("");
    try {
      const res = await fetch("/api/wallet/qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrPayload, amount: numAmount, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || "Pembayaran QRIS gagal.");
        setLoading(false);
        return;
      }
      setLoading(false);
      setPinOpen(false);
      onSuccess(data.wallet, data.receipt);
    } catch {
      setPinError("Koneksi bermasalah.");
      setLoading(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-[440px] rounded-[32px] bg-[var(--panel)] p-5 overflow-hidden animate-modal-pop">
          <div className="flex items-center justify-between pb-3">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              aria-label="Tutup modal QRIS"
              className="w-11 h-11 rounded-full bg-[var(--panel2)] grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex gap-1 bg-[var(--panel2)] rounded-full p-1 md:hidden">
              <button
                type="button"
                onClick={() => {
                  setTab("pay");
                  setError("");
                }}
                className={`px-3.5 py-1.5 text-xs rounded-full cursor-pointer ${
                  tab === "pay"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Bayar QRIS
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setTab("receive");
                  setError("");
                }}
                className={`px-3.5 py-1.5 text-xs rounded-full cursor-pointer ${
                  tab === "receive"
                    ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                    : "text-[var(--mute)]"
                }`}
              >
                Minta
              </button>
            </div>
            <b className="hidden md:block text-base font-semibold">Minta uang</b>
            <span className="w-11" />
          </div>

          {tab === "receive" ? (
            <div className="p-6 flex flex-col items-center text-center space-y-4">
              <div className="p-3 rounded-[18px] bg-white border border-[var(--p-border)]">
                {myQrUrl ? (
                  <Image src={myQrUrl} alt="Kode QR MEwalletin" width={208} height={208} unoptimized className="w-52 h-52 block" />
                ) : (
                  <div className="w-52 h-52 flex items-center justify-center text-black text-xs">
                    Memuat QR...
                  </div>
                )}
              </div>
              <div>
                <p className="font-semibold text-base">{user.name}</p>
                <p className="font-num text-xs text-[var(--p-muted)] mt-1">
                  {user.cardNumber}
                </p>
                <p className="font-num text-xs text-[var(--p-muted)] mt-0.5">
                  {user.email} · {user.phone}
                </p>
              </div>
              <p className="text-xs text-[var(--p-muted)] max-w-[36ch]">
                Tunjukkan kode QR ini ke pengirim atau salin nomor kartu akunmu.
              </p>
              <div className="flex gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(user.cardNumber)
                      .then(() => onToast("Nomor kartu disalin"));
                  }}
                  className="flex-1 h-11 rounded-full bg-[var(--p-accent)] text-[var(--p-accent-ink)] text-xs font-semibold cursor-pointer"
                >
                  Salin nomor kartu
                </button>
                <a
                  href={myQrUrl || "#"}
                  download={`minta-${user.name.toLowerCase().replace(/\s+/g, "-")}.png`}
                  className="flex-1 h-11 rounded-full border border-[var(--p-border)] bg-[var(--p-bg)] text-xs font-medium inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Unduh QR
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={validatePay} className="p-5 space-y-4 max-h-[82vh] overflow-auto">
              {/* Scan (HP only) & Upload Actions (PC + HP) */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => (scanning ? stopCamera() : startCamera())}
                    className="md:hidden h-11 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-bg)] hover:border-[var(--p-accent)] text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[var(--p-accent)]" />
                    {scanning ? "Hentikan Kamera" : "Pindai Kamera (HP)"}
                  </button>
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (!file) return;
                      const input = e.currentTarget.querySelector("input");
                      if (input) {
                        const dt = new DataTransfer();
                        dt.items.add(file);
                        input.files = dt.files;
                        input.dispatchEvent(new Event("change", { bubbles: true }));
                      }
                    }}
                    className="h-12 rounded-[14px] border border-dashed border-[var(--p-border)] bg-[var(--p-bg)] hover:border-[var(--p-accent)] text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer px-3"
                  >
                    <Upload className="w-4 h-4 text-[var(--p-accent)]" />
                    <span>Unggah atau Seret Gambar QR (PNG / JPG)</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadQr} />
                  </label>
                </div>
                <p className="hidden md:block text-[11px] text-[var(--p-muted)] m-0">
                  Di PC tanpa kamera, unggah file gambar QR (bisa unduh dari tab QR Saya), pilih
                  merchant demo, atau tempel kode QR di bawah.
                </p>
              </div>

              {scanning ? (
                <div className="rounded-[6px] overflow-hidden border border-[var(--p-accent)] bg-black">
                  <video ref={videoRef} className="w-full h-48 object-cover" muted playsInline />
                </div>
              ) : null}

              {/* Quick Demo Merchants */}
              <div>
                <p className="text-[11px] text-[var(--p-muted)] mb-2">Atau pilih merchant QRIS cepat:</p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_QR_MERCHANTS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        applyDecodedPayload(`MEW:MERCHANT:${m.name}:${m.city}:${m.defaultAmount}`)
                      }
                      className="p-2.5 rounded-[4px] border border-[var(--p-border)] bg-[var(--p-bg)] hover:border-[var(--p-accent)] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-[var(--p-accent)] shrink-0" />
                        <span className="text-xs font-medium truncate">{m.name}</span>
                      </div>
                      <p className="text-[11px] text-[var(--p-muted)] font-mono-num mt-0.5">
                        {formatRp(m.defaultAmount)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="qr-raw" className="block text-xs text-[var(--p-muted)] mb-1.5">
                  Kode / Payload QRIS
                </label>
                <input
                  id="qr-raw"
                  type="text"
                  value={qrPayload}
                  onChange={(e) => applyDecodedPayload(e.target.value)}
                  placeholder="MEW:USER:siti@mewalletin.id atau tempel kode QR"
                  className="w-full h-10 px-3 rounded-[4px] border border-[var(--p-border)] bg-[var(--p-bg)] font-mono-num text-xs"
                />
              </div>

              {parsedTarget ? (
                <div className="rounded-[4px] border border-[var(--p-accent)]/40 bg-[var(--p-bg)] p-3 flex items-center gap-2.5">
                  <QrCode className="w-4 h-4 text-[var(--p-accent)] shrink-0" />
                  <div>
                    <p className="text-xs font-medium">{parsedTarget.label}</p>
                    <p className="text-[11px] text-[var(--p-muted)]">{parsedTarget.sub}</p>
                  </div>
                </div>
              ) : null}

              <div>
                <div className="flex justify-between text-xs text-[var(--p-muted)] mb-1.5">
                  <label htmlFor="qr-amt">Nominal Bayar (Rp)</label>
                  <span className="font-mono-num">Saldo: {formatRp(user.balance)}</span>
                </div>
                <input
                  id="qr-amt"
                  type="text"
                  inputMode="numeric"
                  value={numAmount ? numAmount.toLocaleString("id-ID") : ""}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder="0"
                  className="w-full h-12 px-3.5 rounded-[4px] border border-[var(--p-border)] bg-[var(--p-bg)] font-mono-num text-xl font-semibold"
                />
              </div>

              {error ? <p className="text-xs text-[var(--p-danger)]">{error}</p> : null}

              <button
                type="submit"
                className="w-full h-11 rounded-[4px] bg-[var(--p-accent)] text-[var(--p-accent-ink)] font-medium text-sm cursor-pointer"
              >
                Lanjut Konfirmasi PIN
              </button>
            </form>
          )}
        </div>
      </div>

      <PinModal
        open={pinOpen}
        title="Konfirmasi Bayar QRIS"
        subtitle={`Bayar ${formatRp(numAmount)} ke ${parsedTarget?.sub || "Merchant QRIS"}.`}
        loading={loading}
        error={pinError}
        onClose={() => setPinOpen(false)}
        onSubmit={submitQris}
      />
    </>
  );
}
