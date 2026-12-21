import Link from "next/link";

type BrandProps = {
  href?: string;
  theme?: "dark" | "light";
  compact?: boolean;
};

/**
 * Shared brand lockup: both agency logos grouped on the left, followed by
 * the one-line agency title and the system subtitle.
 * Used on the public portal, dashboard header and login screen.
 */
export default function Brand({ href = "/", theme = "dark", compact = false }: BrandProps) {
  const dark = theme === "dark";

  const logoClass = compact ? "h-6 w-auto sm:h-9" : "h-7 w-auto sm:h-11 md:h-12";
  const titleClass = compact
    ? "text-[10px] sm:text-base md:text-lg tracking-[0.04em] sm:tracking-[0.06em]"
    : "text-[10.5px] sm:text-lg md:text-xl tracking-[0.04em] sm:tracking-[0.07em]";
  const lineClass = compact ? "text-[6px] sm:text-[8px]" : "text-[7px] sm:text-[9px] md:text-[10px]";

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

      <span className="flex min-w-0 flex-col justify-center leading-none">
        <span
          className={`${titleClass} whitespace-nowrap font-black uppercase ${titleColor}`}
        >
          Công an phường Tân Hưng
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
