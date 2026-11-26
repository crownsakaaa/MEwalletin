"use client";

import { useEffect, useState } from "react";

interface BurstCheckBadgeProps {
  animate?: boolean;
  delayMs?: number;
  sizeClass?: string;
}

export function randomLoadingDelayMs(): number {
  return 3000 + Math.floor(Math.random() * 2001); // 3000ms - 5000ms
}

const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const angle = i * (360 / 16) + (i % 2 === 0 ? 0 : 7);
  return {
    rot: `${angle}deg`,
    dist: i % 3 === 0 ? "108px" : i % 2 === 0 ? "88px" : "74px",
    isStreak: i % 2 === 0,
    isLight: i % 4 === 1,
    delay: `${(i % 3) * 28}ms`,
  };
});

export function BurstCheckBadge({
  animate = true,
  delayMs = 3500,
  sizeClass = "w-20 h-20",
}: BurstCheckBadgeProps) {
  const [done, setDone] = useState(!animate);

  useEffect(() => {
    if (!animate) return;
    const timer = setTimeout(() => setDone(true), delayMs);
    return () => clearTimeout(timer);
  }, [animate, delayMs]);

  if (!done) {
    return (
      <div className={`relative ${sizeClass} grid place-items-center`} aria-label="Memproses">
        <span className="absolute inset-0 rounded-full border-[4px] border-[var(--panel2)] border-t-[var(--lime)] border-r-[var(--lime)]/40 animate-spin" />
        <span
          className="absolute inset-2.5 rounded-full border-[2.5px] border-transparent border-b-[var(--lime)]/75 animate-spin"
          style={{ animationDirection: "reverse", animationDuration: "0.9s" }}
        />
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--lime)] animate-pulse" />
      </div>
    );
  }

  return (
    <div className={`relative ${sizeClass} grid place-items-center overflow-visible`}>
      {animate ? (
        <>
          {/* Outer double shockwaves */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 rounded-full border-[var(--lime)] animate-burst-shockwave"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 rounded-full border-white/75 animate-burst-shockwave"
            style={{ animationDelay: "90ms" }}
          />

          {/* 16 radial explosion particles shooting outside the 80px circle */}
          {SPARKS.map((s, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 top-1/2 z-20 rounded-full animate-spark-shoot ${
                s.isStreak ? "w-4 h-[3px]" : "w-2 h-2"
              } ${s.isLight ? "bg-white" : "bg-[var(--lime)]"}`}
              style={
                {
                  "--rot": s.rot,
                  "--dist": s.dist,
                  animationDelay: s.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </>
      ) : null}

      <span
        className={`relative z-10 w-full h-full rounded-full bg-[var(--lime)] text-[var(--onlime)] grid place-items-center ${
          animate ? "animate-burst-pop" : ""
        }`}
        style={
          animate
            ? { boxShadow: "0 0 32px rgba(198, 244, 50, 0.45)" }
            : undefined
        }
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[46%] h-[46%] overflow-visible"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline
            points="5 13 9 17 19 7"
            pathLength={100}
            className={animate ? "animate-check-draw" : ""}
          />
        </svg>
      </span>
    </div>
  );
}
