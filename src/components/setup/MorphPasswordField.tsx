"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { StrengthTone } from "@/lib/password";

interface MorphPasswordFieldProps {
  value: string;
  onChange: (next: string) => void;
  showPass: boolean;
  onToggleShow?: () => void;
  placeholder: string;
  autoFocus?: boolean;
  maxLength?: number;
  meterPercent?: number;
  meterTone?: StrengthTone;
  ariaLabel?: string;
}

function getAudioContext(ref: React.MutableRefObject<AudioContext | null>): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!ref.current) ref.current = new AudioCtx();
    if (ref.current.state === "suspended") {
      void ref.current.resume();
    }
    return ref.current;
  } catch {
    return null;
  }
}

let cachedNoiseBuffer: AudioBuffer | null = null;
function getClickNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const len = Math.floor(ctx.sampleRate * 0.008); // 8ms crisp noise burst
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

/**
 * Dry mechanical keycap click (no cheesy synth chimes):
 * short filtered noise transient + dampened low keycap thock.
 */
function playKeyClick(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  seed: number,
  variant: "type" | "erase" | "latch" = "type"
) {
  const ctx = getAudioContext(ctxRef);
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const jitter = 0.94 + ((seed * 37) % 13) * 0.01;

    if (variant === "erase") {
      const thud = ctx.createOscillator();
      const gain = ctx.createGain();
      thud.type = "sine";
      thud.frequency.setValueAtTime(145, now);
      thud.frequency.exponentialRampToValueAtTime(68, now + 0.014);
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
      thud.connect(gain);
      gain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.018);
      return;
    }

    if (variant === "latch") {
      // Subtle double mechanical relay click when password locks strong
      [0, 0.032].forEach((offset, idx) => {
        const t = now + offset;
        const src = ctx.createBufferSource();
        src.buffer = getClickNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(idx === 0 ? 2300 : 3100, t);
        filter.Q.setValueAtTime(2.2, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.045 : 0.06, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
        src.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        src.start(t);
      });
      return;
    }

    // Crisp filtered switch transient
    const noise = ctx.createBufferSource();
    noise.buffer = getClickNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2700 * jitter, now);
    bp.Q.setValueAtTime(1.8, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.055, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.009);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Subtle matte keycap thock
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = "sine";
    body.frequency.setValueAtTime(215 * jitter, now);
    body.frequency.exponentialRampToValueAtTime(82, now + 0.012);
    bGain.gain.setValueAtTime(0.035, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.016);
  } catch {
    // ignore audio errors
  }
}

function toneToStroke(tone: StrengthTone): string {
  switch (tone) {
    case "danger":
      return "var(--red)";
    case "warn":
      return "#facc15";
    case "good":
      return "#4ade80";
    case "lime":
      return "var(--lime)";
    default:
      return "var(--line)";
  }
}

export function MorphPasswordField({
  value,
  onChange,
  showPass,
  onToggleShow,
  placeholder,
  autoFocus,
  maxLength = 32,
  meterPercent,
  meterTone = "idle",
  ariaLabel,
}: MorphPasswordFieldProps) {
  const [peekIndex, setPeekIndex] = useState<number | null>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevLenRef = useRef(value.length);
  const prevToneRef = useRef<StrengthTone>(meterTone);

  useEffect(() => {
    const audioBox = audioRef;
    const timerBox = peekTimerRef;
    return () => {
      if (timerBox.current) clearTimeout(timerBox.current);
      if (audioBox.current) {
        void audioBox.current.close().catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    if (
      (meterTone === "good" || meterTone === "lime") &&
      prevToneRef.current !== "good" &&
      prevToneRef.current !== "lime"
    ) {
      playKeyClick(audioRef, value.length, "latch");
    }
    prevToneRef.current = meterTone;
  }, [meterTone, value.length]);

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.value.slice(0, maxLength);
    const prevLen = prevLenRef.current;
    prevLenRef.current = next.length;

    if (next.length > prevLen) {
      const idx = Math.max(0, (e.target.selectionStart ?? next.length) - 1);
      setPeekIndex(idx);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      peekTimerRef.current = setTimeout(() => setPeekIndex(null), 500);
      playKeyClick(audioRef, next.length, "type");
    } else if (next.length < prevLen) {
      setPeekIndex(null);
      playKeyClick(audioRef, next.length, "erase");
    }

    setScrollLeft(e.target.scrollLeft);
    onChange(next);
  }

  function handleToggle() {
    if (!onToggleShow) return;
    playKeyClick(audioRef, 1, "type");
    onToggleShow();
  }

  const hasOutlineMeter = typeof meterPercent === "number";
  const clampedPercent = hasOutlineMeter ? Math.max(0, Math.min(100, meterPercent)) : 0;
  const strokeColor = toneToStroke(meterTone);

  return (
    <div
      className="relative rounded-[14px] bg-[var(--panel2)] overflow-hidden"
      style={{
        boxShadow:
          meterTone === "lime"
            ? "0 0 20px rgba(198,244,50,0.16)"
            : meterTone === "danger" && value.length > 0
            ? "0 0 16px rgba(255,122,107,0.14)"
            : undefined,
      }}
    >
      {/* Animated SVG Perimeter Outline Meter */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
        preserveAspectRatio="none"
      >
        <rect
          x="1"
          y="1"
          width="calc(100% - 2px)"
          height="calc(100% - 2px)"
          rx="13"
          ry="13"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.5"
          strokeOpacity="0.9"
        />
        {hasOutlineMeter && clampedPercent > 0 ? (
          <rect
            x="1"
            y="1"
            width="calc(100% - 2px)"
            height="calc(100% - 2px)"
            rx="13"
            ry="13"
            fill="none"
            pathLength={100}
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="100 100"
            strokeDashoffset={100 - clampedPercent}
            style={{
              transition:
                "stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms ease",
            }}
          />
        ) : null}
      </svg>

      {/* Monospace seamless dot <-> letter morphing layer */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 flex items-center overflow-hidden ${
          onToggleShow ? "right-11" : "right-4"
        } pl-4`}
      >
        {value.length === 0 ? (
          <span className="text-[15px] text-[var(--mute)]/75 truncate">{placeholder}</span>
        ) : (
          <div
            className="flex items-center whitespace-nowrap text-[17px] leading-none"
            style={{
              fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
              letterSpacing: "0px",
              fontVariantLigatures: "none",
              fontFeatureSettings: '"liga" 0, "calt" 0',
              transform: `translateX(-${scrollLeft}px)`,
            }}
          >
            {Array.from(value).map((ch, idx) => {
              const revealed = showPass || idx === peekIndex;
              const isJustTyped = !showPass && idx === peekIndex;
              const delayMs = showPass ? Math.min(idx * 18, 200) : 0;

              return (
                <span
                  key={idx}
                  className="relative inline-flex items-center justify-center w-[1ch] h-[1.5em]"
                >
                  <span
                    className={`absolute block w-[7px] h-[7px] rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      meterTone === "danger" ? "bg-[var(--red)]" : "bg-[var(--text)]"
                    } ${
                      revealed
                        ? "opacity-0 scale-[0.2] blur-[3px] -rotate-45"
                        : "opacity-100 scale-100 blur-0 rotate-0"
                    }`}
                    style={{ transitionDelay: `${delayMs}ms` }}
                  />
                  <span
                    className={`inline-block transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isJustTyped
                        ? "text-[var(--lime)]"
                        : meterTone === "danger"
                        ? "text-[var(--red)]"
                        : "text-[var(--text)]"
                    } ${
                      revealed
                        ? "opacity-100 scale-100 blur-0 translate-y-0"
                        : "opacity-0 scale-50 blur-[3px] translate-y-[2px]"
                    }`}
                    style={{ transitionDelay: `${delayMs}ms` }}
                  >
                    {ch === " " ? "\u00A0" : ch}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Real native input (transparent glyphs, maxLength enforced) */}
      <input
        ref={inputRef}
        type="text"
        maxLength={maxLength}
        autoComplete="new-password"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label={ariaLabel || placeholder}
        autoFocus={autoFocus}
        required
        value={value}
        onChange={handleInputChange}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        onKeyUp={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        className={`relative z-10 w-full min-w-0 bg-transparent border-0 rounded-[14px] pl-4 ${
          onToggleShow ? "pr-11" : "pr-4"
        } py-3.5 text-[17px] leading-none text-transparent caret-[var(--lime)] selection:bg-[var(--lime)]/25 focus:outline-none`}
        style={{
          fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
          letterSpacing: "0px",
          fontVariantLigatures: "none",
          fontFeatureSettings: '"liga" 0, "calt" 0',
        }}
      />

      {onToggleShow ? (
        <button
          type="button"
          onClick={handleToggle}
          aria-label={showPass ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-30 text-[var(--mute)] hover:text-[var(--text)] p-1 cursor-pointer transition-colors"
        >
          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      ) : null}
    </div>
  );
}
