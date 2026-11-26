"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignIn, SignUp } from "@clerk/nextjs";
import { BrandMark } from "./BrandMark";

const DEMO_ACCOUNTS = [
  { name: "Daved Pratama", email: "demo@mewalletin.id", bal: "Rp 8.406.620" },
  { name: "Siti Rahma", email: "siti@mewalletin.id", bal: "Rp 2.500.000" },
  { name: "Budi Santoso", email: "budi@mewalletin.id", bal: "Rp 1.750.000" },
];

export function LandingAuth({ clerkEnabled = false }: { clerkEnabled?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDemoLogin(email: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: email, password: "demo123" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk akun demo.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
      setLoading(false);
    }
  }

  return (
    <section
      id="login"
      className="min-h-screen grid md:grid-cols-[1.1fr_1fr] bg-[var(--bg)] text-[var(--text)]"
    >
      {/* Left Hero Panel (Exact aesthetic from crownsakaaa/MEwalletin) */}
      <div
        className="p-7 md:p-12 flex flex-col gap-6 overflow-hidden"
        style={{
          background:
            "radial-gradient(120% 90% at 20% 100%, rgba(198,244,50,.28), transparent 60%), var(--panel)",
        }}
      >
        <div className="flex items-center gap-2.5 font-bold text-xl">
          <BrandMark size={34} />
          <span>MEwalletin</span>
        </div>

        <div>
          <h1 className="text-[clamp(28px,3.2vw,42px)] font-bold leading-[1.06] max-w-[16ch] mb-2.5">
            Uang kamu, satu genggaman.
          </h1>
          <p className="text-[var(--mute)] max-w-[36ch] m-0">
            Kirim, terima, bayar QRIS, tagihan, dan pantau saldo dari HP maupun komputer.
          </p>
        </div>

        {/* Exact PC + Phone Device Mockups from MEwalletin repo */}
        <div className="relative mt-auto pb-[5%] hidden md:block">
          <svg
            className="block w-[80%]"
            viewBox="0 0 640 410"
            role="img"
            aria-label="Dashboard MEwalletin di komputer"
          >
            <rect width="640" height="384" rx="16" fill="#1c221c" />
            <rect x="10" y="10" width="620" height="364" rx="8" className="s-bg" />
            <path d="M268 384h104l14 22H254z" fill="#1c221c" />
            <rect x="226" y="404" width="188" height="6" rx="3" fill="#252c25" />
            <rect x="24" y="26" width="16" height="16" rx="5" className="s-l" />
            <rect x="24" y="54" width="28" height="94" rx="14" className="s-p" />
            <circle cx="38" cy="70" r="10" className="s-t" />
            <rect x="33" y="96" width="10" height="8" rx="2" className="s-m" />
            <rect x="33" y="122" width="10" height="10" rx="2" className="s-m" />
            <circle cx="38" cy="172" r="14" className="s-p" />
            <text x="68" y="40" className="s-t" fontSize="13" fontWeight="700">
              Selamat pagi, Daved
            </text>
            <text x="68" y="54" className="s-m" fontSize="8">
              Saldo kamu saat ini Rp 8.406.620.
            </text>
            <circle cx="604" cy="42" r="11" className="s-l" />
            <rect x="68" y="74" width="166" height="106" rx="13" className="s-l" />
            <circle cx="86" cy="92" r="6" className="s-o" />
            <circle cx="93" cy="92" r="6" className="s-o" opacity=".45" />
            <text x="82" y="130" className="s-o" fontSize="8" opacity=".7">
              Total saldo
            </text>
            <text x="82" y="150" className="s-o" fontSize="18">
              Rp 8.406.620
            </text>
            <text x="82" y="167" className="s-o" fontSize="7" opacity=".7">
              •••• •••• •••• 5467
            </text>
            <rect x="68" y="188" width="38" height="28" rx="9" className="s-p" />
            <rect x="110" y="188" width="38" height="28" rx="9" className="s-p" />
            <rect x="152" y="188" width="38" height="28" rx="9" className="s-p" />
            <rect x="194" y="188" width="40" height="28" rx="9" className="s-p" />
            <rect x="242" y="74" width="180" height="142" rx="13" className="s-p" />
            <text x="256" y="94" className="s-t" fontSize="9" fontWeight="700">
              Pengeluaran
            </text>
            <text x="256" y="120" className="s-t" fontSize="17">
              Rp 1.100.000
            </text>
            <rect x="256" y="130" width="98" height="6" rx="2" className="s-l" />
            <rect x="356" y="130" width="42" height="6" rx="2" className="s-y" />
            <rect x="400" y="130" width="10" height="6" rx="2" className="s-g" />
            <rect x="256" y="152" width="6" height="6" rx="1" className="s-l" />
            <text x="268" y="158.5" className="s-m" fontSize="8">
              Transfer
            </text>
            <text x="408" y="158.5" textAnchor="end" className="s-t" fontSize="8">
              Rp 700.000
            </text>
            <rect x="256" y="172" width="6" height="6" rx="1" className="s-y" />
            <text x="268" y="178.5" className="s-m" fontSize="8">
              Tagihan
            </text>
            <text x="408" y="178.5" textAnchor="end" className="s-t" fontSize="8">
              Rp 300.000
            </text>
            <rect x="256" y="192" width="6" height="6" rx="1" className="s-g" />
            <text x="268" y="198.5" className="s-m" fontSize="8">
              QRIS
            </text>
            <text x="408" y="198.5" textAnchor="end" className="s-t" fontSize="8">
              Rp 100.000
            </text>
            <rect x="430" y="74" width="190" height="142" rx="13" className="s-p" />
            <text x="444" y="94" className="s-t" fontSize="9" fontWeight="700">
              Tukar mata uang
            </text>
            <rect x="444" y="104" width="162" height="26" rx="9" className="s-p2" />
            <text x="454" y="115" className="s-m" fontSize="6">
              Kamu kirim
            </text>
            <text x="454" y="125" className="s-t" fontSize="8">
              IDR
            </text>
            <text x="596" y="122" textAnchor="end" className="s-t" fontSize="10">
              500.000
            </text>
            <rect x="444" y="134" width="162" height="26" rx="9" className="s-p2" />
            <text x="454" y="145" className="s-m" fontSize="6">
              Penerima dapat
            </text>
            <text x="454" y="155" className="s-t" fontSize="8">
              USD
            </text>
            <text x="596" y="152" textAnchor="end" className="s-t" fontSize="10">
              30,77
            </text>
            <rect x="444" y="168" width="162" height="26" rx="13" className="s-t" />
            <text x="525" y="184" textAnchor="middle" fontSize="8" fontWeight="600" fill="#0b1405">
              Tukar sekarang
            </text>
            <rect x="68" y="224" width="166" height="134" rx="13" className="s-p" />
            <text x="82" y="244" className="s-t" fontSize="9" fontWeight="700">
              Transaksi terbaru
            </text>
            <circle cx="92" cy="266" r="9" className="s-p2" />
            <text x="108" y="266" className="s-t" fontSize="8">
              Budi Santoso
            </text>
            <text x="220" y="266" textAnchor="end" className="s-r" fontSize="8">
              -Rp 150.000
            </text>
            <circle cx="92" cy="292" r="9" className="s-p2" />
            <text x="108" y="292" className="s-t" fontSize="8">
              Siti Rahma
            </text>
            <text x="220" y="292" textAnchor="end" className="s-l" fontSize="8">
              +Rp 450.000
            </text>
            <circle cx="92" cy="318" r="9" className="s-p2" />
            <text x="108" y="318" className="s-t" fontSize="8">
              Token PLN
            </text>
            <text x="220" y="318" textAnchor="end" className="s-r" fontSize="8">
              -Rp 102.500
            </text>
            <rect x="242" y="224" width="378" height="134" rx="13" className="s-p" />
            <text x="256" y="244" className="s-t" fontSize="9" fontWeight="700">
              Pemasukan
            </text>
            <text x="256" y="268" className="s-t" fontSize="17">
              Rp 2.950.000
            </text>
            <rect x="256" y="338" width="350" height="1" className="s-p2" />
            <rect x="262" y="304" width="22" height="34" rx="2" className="s-l" opacity=".4" />
            <rect x="314" y="320" width="22" height="18" rx="2" className="s-l" opacity=".4" />
            <rect x="366" y="312" width="22" height="26" rx="2" className="s-l" opacity=".4" />
            <rect x="418" y="326" width="22" height="12" rx="2" className="s-l" opacity=".4" />
            <rect x="470" y="298" width="22" height="40" rx="2" className="s-l" opacity=".4" />
            <rect x="522" y="316" width="22" height="22" rx="2" className="s-l" opacity=".4" />
            <rect x="574" y="286" width="22" height="52" rx="2" className="s-l" />
          </svg>

          <svg
            className="absolute right-[1%] bottom-0 w-[27%] drop-shadow-[0_18px_28px_rgba(0,0,0,0.5)]"
            viewBox="0 0 200 410"
            role="img"
            aria-label="Dashboard MEwalletin di HP"
          >
            <rect width="200" height="410" rx="34" fill="#1c221c" />
            <rect x="6" y="6" width="188" height="398" rx="29" className="s-bg" />
            <rect x="72" y="14" width="56" height="15" rx="7.5" fill="#000" />
            <text x="20" y="58" className="s-t" fontSize="12" fontWeight="700">
              Selamat pagi, Daved
            </text>
            <text x="20" y="71" className="s-m" fontSize="7">
              Saldo kamu saat ini Rp 8.406.620.
            </text>
            <circle cx="172" cy="60" r="10" className="s-l" />
            <rect x="18" y="84" width="164" height="98" rx="14" className="s-l" />
            <circle cx="36" cy="102" r="6" className="s-o" />
            <circle cx="43" cy="102" r="6" className="s-o" opacity=".45" />
            <text x="32" y="140" className="s-o" fontSize="8" opacity=".7">
              Total saldo
            </text>
            <text x="32" y="159" className="s-o" fontSize="18">
              Rp 8.406.620
            </text>
            <text x="32" y="173" className="s-o" fontSize="7" opacity=".7">
              •••• •••• •••• 5467
            </text>
            <rect x="18" y="190" width="37" height="30" rx="9" className="s-p" />
            <rect x="60" y="190" width="37" height="30" rx="9" className="s-p" />
            <rect x="102" y="190" width="37" height="30" rx="9" className="s-p" />
            <rect x="145" y="190" width="37" height="30" rx="9" className="s-p" />
            <rect x="18" y="228" width="164" height="112" rx="14" className="s-p" />
            <text x="32" y="248" className="s-t" fontSize="9" fontWeight="700">
              Pengeluaran
            </text>
            <text x="32" y="270" className="s-t" fontSize="16">
              Rp 1.100.000
            </text>
            <rect x="32" y="280" width="84" height="6" rx="2" className="s-l" />
            <rect x="118" y="280" width="36" height="6" rx="2" className="s-y" />
            <rect x="156" y="280" width="12" height="6" rx="2" className="s-g" />
            <rect x="32" y="300" width="6" height="6" rx="1" className="s-l" />
            <text x="44" y="306.5" className="s-m" fontSize="8">
              Transfer
            </text>
            <text x="168" y="306.5" textAnchor="end" className="s-t" fontSize="8">
              Rp 700.000
            </text>
            <rect x="32" y="318" width="6" height="6" rx="1" className="s-y" />
            <text x="44" y="324.5" className="s-m" fontSize="8">
              Tagihan
            </text>
            <text x="168" y="324.5" textAnchor="end" className="s-t" fontSize="8">
              Rp 300.000
            </text>
            <rect x="14" y="356" width="172" height="40" rx="20" className="s-p" />
            <rect x="20" y="361" width="46" height="30" rx="15" className="s-l" />
            <circle cx="104" cy="376" r="5" className="s-m" />
            <circle cx="130" cy="376" r="5" className="s-m" />
            <circle cx="160" cy="376" r="5" className="s-m" />
          </svg>
        </div>
      </div>

      {/* Right Auth Panel — Full Clerk SignIn / SignUp + Demo Accounts */}
      <div className="grid place-items-center p-6 sm:p-8 overflow-y-auto">
        <div className="w-[min(420px,100%)] flex flex-col items-center gap-4">
          <div className="flex gap-1 bg-[var(--panel2)] rounded-full p-1 self-center">
            <button
              type="button"
              onClick={() => setMode("in")}
              className={`px-5 py-2 rounded-full text-sm cursor-pointer transition-colors ${
                mode === "in"
                  ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                  : "text-[var(--mute)]"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setMode("up")}
              className={`px-5 py-2 rounded-full text-sm cursor-pointer transition-colors ${
                mode === "up"
                  ? "bg-[var(--bg)] text-[var(--text)] font-semibold"
                  : "text-[var(--mute)]"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {clerkEnabled ? (
            mode === "in" ? (
              <SignIn
                routing="hash"
                fallbackRedirectUrl="/setup-account"
                signUpUrl="/sign-up"
              />
            ) : (
              <SignUp
                routing="hash"
                fallbackRedirectUrl="/setup-account"
                signInUrl="/sign-in"
              />
            )
          ) : (
            <div className="w-full rounded-[24px] bg-[var(--panel)] p-6 text-sm text-[var(--mute)]">
              Clerk belum aktif. Pastikan <code className="text-[var(--lime)]">.env.local</code>{" "}
              berisi key Clerk yang valid.
            </div>
          )}

          {/* Quick Demo Accounts for School Presentation */}
          <div className="w-full bg-[var(--panel2)] rounded-[20px] p-4 text-[13px] text-[var(--mute)] space-y-2.5">
            <p className="m-0">
              Demo cepat tanpa daftar (PIN <b className="text-[var(--text)] font-num">123456</b>):
            </p>
            {error ? (
              <p className="text-xs text-[var(--red)] m-0" role="alert">
                {error}
              </p>
            ) : null}
            <div className="grid gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="w-full text-left px-3.5 py-2.5 rounded-[12px] bg-[var(--panel)] hover:border-[var(--lime)] border border-[var(--line)] flex items-center justify-between text-xs cursor-pointer transition-colors disabled:opacity-60"
                >
                  <span>
                    <b className="text-[var(--text)] block">{acc.name}</b>
                    <span className="text-[var(--mute)]">{acc.email}</span>
                  </span>
                  <span className="font-num text-[var(--lime)] font-medium">{acc.bal} →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
