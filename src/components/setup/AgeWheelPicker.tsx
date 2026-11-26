"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface BirthWheelValue {
  day: number;
  month: number;
  year: number;
  age: number;
  birthDate: string;
}

interface AgeWheelPickerProps {
  day: number;
  month: number;
  year: number;
  onChange: (next: BirthWheelValue) => void;
  minYear?: number;
  maxYear?: number;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const FULL_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const ITEM_PITCH = 48;
const WHEEL_RADIUS = 114;
const STEP_ANGLE_DEG = 24;
const VISIBLE_RADIUS = 3;

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatBirthDateId(birthDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return birthDate;
  const [, y, mStr, dStr] = match;
  const m = Number(mStr);
  const d = Number(dStr);
  const monthName = FULL_MONTHS[m - 1] || mStr;
  return `${d} ${monthName} ${y}`;
}

export function computeExactAge(birthDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return 0;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const now = new Date();
  let age = now.getFullYear() - y;
  const nm = now.getMonth() + 1;
  const nd = now.getDate();
  if (nm < m || (nm === m && nd < d)) age -= 1;
  return Math.max(0, age);
}

function playMechanicalClick(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  speed: number,
  pitchMult: number
) {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const strength = Math.min(1.05, Math.max(0.42, 0.48 + Math.abs(speed) * 0.025));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1460 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchMult, now + 0.013);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1 * strength, now + 0.0012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.017);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(185 * pitchMult, now);
    sub.frequency.exponentialRampToValueAtTime(68 * pitchMult, now + 0.016);

    subGain.gain.setValueAtTime(0.05 * strength, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.02);
  } catch {
    // ignore audio errors
  }
}

interface WheelColumnProps {
  items: string[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  audioRef: React.MutableRefObject<AudioContext | null>;
  ariaLabel: string;
  pitchMult: number;
  rimSide?: "left" | "right";
  onPulse?: () => void;
}

interface FrameState {
  pos: number;
  vel: number;
  dragging: boolean;
}

function WheelColumn({
  items,
  selectedIndex,
  onSelectIndex,
  audioRef,
  ariaLabel,
  pitchMult,
  rimSide,
  onPulse,
}: WheelColumnProps) {
  const count = items.length;
  const clampIndex = useCallback(
    (idx: number) => Math.max(0, Math.min(count - 1, idx)),
    [count]
  );

  const clampedInit = clampIndex(selectedIndex);
  const [frame, setFrame] = useState<FrameState>({
    pos: clampedInit,
    vel: 0,
    dragging: false,
  });

  const simRef = useRef({
    pos: clampedInit,
    vel: 0,
    dragging: false,
    target: null as number | null,
    lastDetent: clampedInit,
    lastTime: 0,
    pointerId: null as number | null,
    startY: 0,
    startPos: clampedInit,
    movedDistance: 0,
    samples: [] as { pos: number; t: number }[],
  });

  const rafRef = useRef<number | null>(null);
  const colRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectIndex);
  const onPulseRef = useRef(onPulse);

  useEffect(() => {
    onSelectRef.current = onSelectIndex;
  }, [onSelectIndex]);

  useEffect(() => {
    onPulseRef.current = onPulse;
  }, [onPulse]);

  const fireDetent = useCallback(
    (nextDetent: number, speed: number) => {
      const sim = simRef.current;
      if (nextDetent === sim.lastDetent) return;
      sim.lastDetent = nextDetent;
      onPulseRef.current?.();
      onSelectRef.current(nextDetent);
      playMechanicalClick(audioRef, speed, pitchMult);

      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(5);
        } catch {
          // ignore
        }
      }
    },
    [audioRef, pitchMult]
  );

  const stepFnRef = useRef<(now: number) => void>(() => {});
  const scheduleNextFrame = useCallback(() => {
    rafRef.current = requestAnimationFrame((t) => stepFnRef.current(t));
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current === null) {
      simRef.current.lastTime = performance.now();
      scheduleNextFrame();
    }
  }, [scheduleNextFrame]);

  useEffect(() => {
    stepFnRef.current = (now: number) => {
      const sim = simRef.current;
      if (!sim.lastTime) sim.lastTime = now;
      const dt = Math.min(0.032, Math.max(0.001, (now - sim.lastTime) / 1000));
      sim.lastTime = now;

      if (sim.dragging) {
        const newest = sim.samples[sim.samples.length - 1];
        if (newest && now - newest.t > 45) {
          sim.vel *= Math.pow(0.02, dt);
        }
        const detent = clampIndex(Math.round(sim.pos));
        fireDetent(detent, sim.vel);
        setFrame({ pos: sim.pos, vel: sim.vel, dragging: true });
        scheduleNextFrame();
        return;
      }

      if (sim.target !== null) {
        const target = clampIndex(sim.target);
        const displacement = target - sim.pos;
        const accel = displacement * 220 - sim.vel * 22;
        sim.vel += accel * dt;
        sim.pos += sim.vel * dt;

        const detent = clampIndex(Math.round(sim.pos));
        fireDetent(detent, sim.vel);

        if (Math.abs(displacement) < 0.0025 && Math.abs(sim.vel) < 0.03) {
          sim.pos = target;
          sim.vel = 0;
          sim.target = null;
          fireDetent(target, 0);
          setFrame({ pos: target, vel: 0, dragging: false });
          rafRef.current = null;
          return;
        }
      } else {
        const outLow = sim.pos < 0;
        const outHigh = sim.pos > count - 1;

        if (outLow || outHigh) {
          const bound = outLow ? 0 : count - 1;
          const pull = (bound - sim.pos) * 190 - sim.vel * 20;
          sim.vel += pull * dt;
          sim.pos += sim.vel * dt;

          if (Math.abs(sim.pos - bound) < 0.003 && Math.abs(sim.vel) < 0.03) {
            sim.pos = bound;
            sim.vel = 0;
            fireDetent(bound, 0);
            setFrame({ pos: bound, vel: 0, dragging: false });
            rafRef.current = null;
            return;
          }
        } else {
          sim.pos += sim.vel * dt;
          sim.vel *= Math.pow(0.035, dt);

          const detent = clampIndex(Math.round(sim.pos));
          fireDetent(detent, sim.vel);

          if (Math.abs(sim.vel) < 4.5) {
            const displacement = detent - sim.pos;
            const snapAccel = displacement * 230 - sim.vel * 19;
            sim.vel += snapAccel * dt;

            if (Math.abs(displacement) < 0.002 && Math.abs(sim.vel) < 0.025) {
              sim.pos = detent;
              sim.vel = 0;
              setFrame({ pos: detent, vel: 0, dragging: false });
              rafRef.current = null;
              return;
            }
          }
        }
      }

      setFrame({ pos: sim.pos, vel: sim.vel, dragging: false });
      scheduleNextFrame();
    };
  }, [clampIndex, count, fireDetent, scheduleNextFrame]);

  useEffect(() => {
    const sim = simRef.current;
    const clampedTarget = clampIndex(selectedIndex);
    if (!sim.dragging && sim.target === null && Math.abs(sim.vel) < 0.05) {
      if (Math.round(sim.pos) !== clampedTarget) {
        sim.target = clampedTarget;
        ensureLoop();
      }
    }
  }, [clampIndex, ensureLoop, selectedIndex]);

  useEffect(() => {
    const rafBox = rafRef;
    return () => {
      if (rafBox.current !== null) cancelAnimationFrame(rafBox.current);
    };
  }, []);

  useEffect(() => {
    const el = colRef.current;
    if (!el) return;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const sim = simRef.current;
      sim.target = null;
      const deltaIdx = e.deltaY / ITEM_PITCH;
      const clampedVel = Math.max(-40, Math.min(40, sim.vel + deltaIdx * 11.5));
      sim.pos = Math.max(-0.4, Math.min(count - 1 + 0.4, sim.pos + deltaIdx * 0.48));
      sim.vel = clampedVel;
      ensureLoop();
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [count, ensureLoop]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const sim = simRef.current;
    sim.pointerId = e.pointerId;
    sim.dragging = true;
    sim.target = null;
    sim.vel = 0;
    sim.startY = e.clientY;
    sim.startPos = sim.pos;
    sim.movedDistance = 0;
    sim.samples = [{ pos: sim.pos, t: performance.now() }];
    ensureLoop();
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const sim = simRef.current;
    if (!sim.dragging || sim.pointerId !== e.pointerId) return;

    const dy = e.clientY - sim.startY;
    sim.movedDistance = Math.max(sim.movedDistance, Math.abs(dy));

    let nextPos = sim.startPos - dy / ITEM_PITCH;
    if (nextPos < 0) {
      nextPos = nextPos * 0.28;
    } else if (nextPos > count - 1) {
      nextPos = count - 1 + (nextPos - (count - 1)) * 0.28;
    }

    const now = performance.now();
    const prevSample = sim.samples[sim.samples.length - 1];
    if (prevSample && now > prevSample.t) {
      const instVel = (nextPos - prevSample.pos) / ((now - prevSample.t) / 1000);
      sim.vel = sim.vel * 0.35 + instVel * 0.65;
    }

    sim.pos = nextPos;
    sim.samples.push({ pos: nextPos, t: now });
    const cutoff = now - 90;
    while (sim.samples.length > 2 && sim.samples[0].t < cutoff) {
      sim.samples.shift();
    }
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    const sim = simRef.current;
    if (!sim.dragging || sim.pointerId !== e.pointerId) return;
    sim.dragging = false;
    sim.pointerId = null;

    if (cancelled) {
      sim.vel = 0;
      ensureLoop();
      return;
    }

    if (sim.movedDistance < 6) {
      const box = colRef.current?.getBoundingClientRect();
      if (box) {
        const clickOffsetY = e.clientY - (box.top + box.height / 2);
        const clickedDelta = Math.round(clickOffsetY / ITEM_PITCH);
        const clickedIdx = clampIndex(Math.round(sim.pos) + clickedDelta);
        if (clickedIdx !== Math.round(sim.pos)) {
          sim.target = clickedIdx;
          ensureLoop();
          return;
        }
      }
    }

    const now = performance.now();
    const recent = sim.samples.filter((s) => now - s.t <= 85);
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dtSec = Math.max(0.012, (last.t - first.t) / 1000);
      const releaseVel = (last.pos - first.pos) / dtSec;
      sim.vel = Math.max(-50, Math.min(50, releaseVel));
    }
    ensureLoop();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const sim = simRef.current;
    const baseIdx = sim.target !== null ? sim.target : Math.round(sim.pos);
    if (e.key === "ArrowUp") {
      e.preventDefault();
      sim.target = clampIndex(baseIdx - 1);
      ensureLoop();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      sim.target = clampIndex(baseIdx + 1);
      ensureLoop();
    } else if (e.key === "PageUp") {
      e.preventDefault();
      sim.target = clampIndex(baseIdx - 5);
      ensureLoop();
    } else if (e.key === "PageDown") {
      e.preventDefault();
      sim.target = clampIndex(baseIdx + 5);
      ensureLoop();
    }
  }

  const centerIdx = Math.round(frame.pos);
  const safeIdx = clampIndex(centerIdx);
  const speed = Math.abs(frame.vel);
  const motionBlurPx = frame.dragging || speed > 1.2 ? Math.min(2.5, speed * 0.085) : 0;

  const startRender = Math.max(0, centerIdx - VISIBLE_RADIUS);
  const endRender = Math.min(count - 1, centerIdx + VISIBLE_RADIUS);
  const visibleIndices: number[] = [];
  for (let i = startRender; i <= endRender; i++) {
    visibleIndices.push(i);
  }

  const notchBase = Math.floor(frame.pos);
  const notchIndices: number[] = [];
  if (rimSide) {
    for (let n = notchBase - 3.5; n <= notchBase + 3.5; n += 0.5) {
      notchIndices.push(n);
    }
  }

  return (
    <div
      ref={colRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={safeIdx}
      aria-valuetext={items[safeIdx]}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      className={`relative h-full select-none touch-none outline-none focus-visible:bg-[var(--lime)]/5 ${
        frame.dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{ perspective: "820px" }}
    >
      {rimSide ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {notchIndices.map((n) => {
            const d = n - frame.pos;
            const thetaDeg = d * STEP_ANGLE_DEG;
            if (Math.abs(thetaDeg) > 84) return null;
            const thetaRad = (thetaDeg * Math.PI) / 180;
            const y = Math.sin(thetaRad) * WHEEL_RADIUS;
            const opacity = Math.max(0, Math.cos(thetaRad) * 0.52);
            const isMajor = Math.abs(n - Math.round(n)) < 0.01;
            return (
              <div
                key={n.toFixed(1)}
                className={`absolute top-1/2 -mt-[1px] h-[2px] flex items-center ${
                  rimSide === "left" ? "left-2 justify-start" : "right-2 justify-end"
                }`}
                style={{
                  transform: `translate3d(0, ${y.toFixed(2)}px, 0)`,
                  opacity,
                }}
              >
                <span
                  className={`block rounded-full ${
                    isMajor ? "w-2 h-[2px] bg-[var(--mute)]" : "w-1 h-[1.5px] bg-[var(--line)]"
                  }`}
                />
              </div>
            );
          })}
        </div>
      ) : null}

      <div
        className="relative w-full h-full"
        style={{
          transformStyle: "preserve-3d",
          filter: motionBlurPx > 0.08 ? `blur(${motionBlurPx.toFixed(2)}px)` : undefined,
        }}
      >
        {visibleIndices.map((idx) => {
          const d = idx - frame.pos;
          const absD = Math.abs(d);
          const thetaDeg = d * STEP_ANGLE_DEG;
          if (Math.abs(thetaDeg) > 84) return null;

          const thetaRad = (thetaDeg * Math.PI) / 180;
          const y = Math.sin(thetaRad) * WHEEL_RADIUS;
          const z = (Math.cos(thetaRad) - 1) * 85;

          const scale = Math.max(0.58, 1 - absD * 0.13);
          const opacity = Math.max(
            0.12,
            Math.pow(Math.cos(thetaRad), 1.65) * (absD < 0.5 ? 1 : 0.72)
          );
          const depthBlur = absD > 0.7 ? Math.min(1.1, (absD - 0.7) * 0.38) : 0;
          const isCenter = absD < 0.42;

          return (
            <div
              key={idx}
              className="pointer-events-none absolute inset-x-0 top-1/2 -mt-[24px] h-[48px] flex items-center justify-center"
              style={{
                transform: `translate3d(0, ${y.toFixed(2)}px, ${z.toFixed(1)}px) rotateX(${(-thetaDeg).toFixed(2)}deg) scale(${scale.toFixed(4)})`,
                opacity,
                filter: depthBlur > 0.05 ? `blur(${depthBlur.toFixed(2)}px)` : undefined,
                willChange: "transform, opacity",
              }}
            >
              <span
                className={`font-num w-full text-center text-[28px] leading-none font-bold transition-colors duration-100 ${
                  isCenter ? "text-[var(--lime)]" : "text-[var(--text)]"
                }`}
              >
                {items[idx]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AgeWheelPicker({
  day,
  month,
  year,
  onChange,
  minYear = 1925,
  maxYear = new Date().getFullYear() - 13,
}: AgeWheelPickerProps) {
  const audioRef = useRef<AudioContext | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    const audioBox = audioRef;
    const timerBox = pulseTimerRef;
    return () => {
      if (timerBox.current) clearTimeout(timerBox.current);
      if (audioBox.current) {
        void audioBox.current.close().catch(() => undefined);
      }
    };
  }, []);

  const triggerPulse = useCallback(() => {
    setPulsing(true);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulsing(false), 90);
  }, []);

  const safeYear = Math.max(minYear, Math.min(maxYear, year));
  const maxDay = getDaysInMonth(safeYear, month);
  const safeDay = Math.max(1, Math.min(day, maxDay));

  const dayItems = Array.from({ length: maxDay }, (_, i) => String(i + 1).padStart(2, "0"));
  const yearItems = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i));

  function emitUpdate(nextDay: number, nextMonth: number, nextYear: number) {
    const clampedYear = Math.max(minYear, Math.min(maxYear, nextYear));
    const validMaxDay = getDaysInMonth(clampedYear, nextMonth);
    const clampedDay = Math.max(1, Math.min(validMaxDay, nextDay));
    const birthDate = `${clampedYear}-${String(nextMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    onChange({
      day: clampedDay,
      month: nextMonth,
      year: clampedYear,
      age: computeExactAge(birthDate),
      birthDate,
    });
  }

  const currentBirthDate = `${safeYear}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
  const exactAge = computeExactAge(currentBirthDate);

  return (
    <div className="grid gap-3">
      {/* Live exact summary */}
      <div className="text-xs text-[var(--mute)] text-center">
        <span className="font-semibold text-[var(--text)]">
          {safeDay} {FULL_MONTHS[month - 1]} {safeYear}
        </span>{" "}
        · <span className="font-num font-semibold text-[var(--lime)]">{exactAge} tahun</span>
      </div>

      {/* Column labels */}
      <div className="grid grid-cols-3 text-center text-[11px] font-medium uppercase tracking-wider text-[var(--mute)] px-3">
        <span>Tanggal</span>
        <span>Bulan</span>
        <span>Tahun</span>
      </div>

      {/* Unified 3-drum cylinder picker */}
      <div
        className="relative h-[280px] rounded-[24px] bg-[var(--panel)] border border-[var(--line)] overflow-hidden"
        style={{
          boxShadow:
            "inset 0 22px 32px -10px rgba(0,0,0,0.65), inset 0 -22px 32px -10px rgba(0,0,0,0.65)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(95% 58% at 50% 50%, rgba(198,244,50,0.06) 0%, transparent 72%)",
          }}
        />

        {/* Shared center reticle across all 3 columns */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-3 right-3 top-1/2 -mt-[30px] h-[60px] rounded-[16px] bg-[var(--panel2)]/90 border border-[var(--lime)]/45 transition-transform duration-75"
          style={{
            transform: `scale(${pulsing ? 1.015 : 1})`,
            boxShadow: `0 0 ${pulsing ? 28 : 18}px rgba(198,244,50,${pulsing ? 0.18 : 0.08}), inset 0 1px 0 rgba(255,255,255,0.05)`,
          }}
        />

        {/* Three synchronized cylinder drums */}
        <div className="relative h-full grid grid-cols-3 divide-x divide-[var(--line)]/40 px-2">
          <WheelColumn
            items={dayItems}
            selectedIndex={safeDay - 1}
            onSelectIndex={(idx) => emitUpdate(idx + 1, month, safeYear)}
            audioRef={audioRef}
            ariaLabel="Pilih tanggal lahir"
            pitchMult={1.12}
            rimSide="left"
            onPulse={triggerPulse}
          />
          <WheelColumn
            items={SHORT_MONTHS}
            selectedIndex={month - 1}
            onSelectIndex={(idx) => emitUpdate(safeDay, idx + 1, safeYear)}
            audioRef={audioRef}
            ariaLabel="Pilih bulan lahir"
            pitchMult={1.0}
            onPulse={triggerPulse}
          />
          <WheelColumn
            items={yearItems}
            selectedIndex={safeYear - minYear}
            onSelectIndex={(idx) => emitUpdate(safeDay, month, minYear + idx)}
            audioRef={audioRef}
            ariaLabel="Pilih tahun lahir"
            pitchMult={0.88}
            rimSide="right"
            onPulse={triggerPulse}
          />
        </div>

        {/* Symmetric top & bottom fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16"
          style={{
            background: "linear-gradient(to bottom, var(--panel) 8%, transparent 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
          style={{
            background: "linear-gradient(to top, var(--panel) 8%, transparent 100%)",
          }}
        />
      </div>

      <p className="text-[11px] text-[var(--mute)] text-center m-0">
        Geser, scroll, atau klik di setiap roda
      </p>
    </div>
  );
}
