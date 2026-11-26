export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="inline-grid place-items-center shrink-0 rounded-[10px] bg-[var(--lime)] text-[var(--onlime)] font-bold select-none"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.52) }}
      aria-hidden="true"
    >
      M
    </span>
  );
}
