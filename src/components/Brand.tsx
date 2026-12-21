import Link from "next/link";

type BrandProps = {
  href?: string;
  theme?: "dark" | "light";
  compact?: boolean;
};

/**
 * Shared brand lockup: both agency logos grouped on the left, followed by
 * a two-tier wordmark. Used on the public portal, dashboard header and login.
 */
export default function Brand({ href = "/", theme = "dark", compact = false }: BrandProps) {
  const dark = theme === "dark";

  const logoClass = compact ? "h-7 w-auto sm:h-10" : "h-9 w-auto sm:h-11 md:h-12";
  const kickerClass = compact
    ? "text-[7px] sm:text-[9px]"
    : "text-[8px] sm:text-[10px] md:text-[11px]";
  const titleClass = compact
    ? "text-[13px] sm:text-lg"
    : "text-base sm:text-xl md:text-2xl";
  const lineClass = compact ? "text-[6px] sm:text-[8px]" : "text-[7px] sm:text-[9px] md:text-[10px]";

  const kickerColor = dark ? "text-amber-300/90" : "text-amber-700";
  const titleColor = dark ? "text-white" : "text-slate-900";
  const subColor = dark ? "text-cyan-300/80" : "text-cyan-700";

  return (
    <Link
      href={href}
      aria-label="Công an phường Tân Hưng — Hệ thống kiểm tra quân số"
      className="group flex min-w-0 items-center gap-2.5 sm:gap-3.5"
    >
      <span className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <img
          src="/brand/doan-logo.png"
          alt="Đoàn Thanh niên Cộng sản Hồ Chí Minh"
          width={238}
          height={260}
          className={`${logoClass} shrink-0 drop-shadow-[0_2px_10px_rgba(248,113,113,0.22)] transition-transform duration-300 group-hover:scale-105`}
        />
        <img
          src="/brand/ca-emblem.png"
          alt="Công an phường Tân Hưng"
          width={360}
          height={309}
          className={`${logoClass} shrink-0 drop-shadow-[0_2px_10px_rgba(250,204,21,0.28)] transition-transform duration-300 group-hover:scale-105`}
        />
      </span>

      <span
        aria-hidden
        className={`hidden h-9 w-px shrink-0 sm:block ${
          dark ? "bg-gradient-to-b from-transparent via-cyan-400/40 to-transparent" : "bg-slate-200"
        }`}
      />

      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={`${kickerClass} whitespace-nowrap font-semibold uppercase tracking-[0.2em] ${kickerColor}`}
        >
          Công an phường
        </span>
        <span
          className={`${titleClass} mt-1 whitespace-nowrap font-black uppercase tracking-[0.06em] ${titleColor}`}
        >
          Tân Hưng
        </span>
        <span
          className={`${lineClass} mt-1.5 whitespace-nowrap font-medium uppercase tracking-[0.08em] ${subColor}`}
        >
          Hệ thống kiểm tra quân số
        </span>
      </span>
    </Link>
  );
}
