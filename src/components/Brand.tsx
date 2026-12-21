import Link from "next/link";

type BrandProps = {
  href?: string;
  theme?: "dark" | "light";
  compact?: boolean;
};

/**
 * Shared brand lockup: Công an hiệu + wordmark + Đoàn logo.
 * Used on the public portal, admin dashboard header and login screen.
 */
export default function Brand({ href = "/", theme = "dark", compact = false }: BrandProps) {
  const dark = theme === "dark";

  const logoClass = compact ? "h-8 w-auto sm:h-10" : "h-9 w-auto sm:h-12 md:h-14";
  const titleClass = compact ? "text-sm sm:text-lg" : "text-base sm:text-xl md:text-2xl";
  const lineClass = compact ? "text-[6.5px] sm:text-[8px]" : "text-[7px] sm:text-[9px] md:text-[10px]";

  return (
    <Link
      href={href}
      aria-label="CAPTANHUNG — Hệ thống kiểm tra quân số"
      className="group flex min-w-0 items-center gap-2 sm:gap-3"
    >
      <img
        src="/brand/ca-emblem.png"
        alt="Công an phường Tân Hưng"
        width={360}
        height={309}
        className={`${logoClass} shrink-0 drop-shadow-[0_2px_10px_rgba(250,204,21,0.28)] transition-transform duration-300 group-hover:scale-105`}
      />

      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={`${lineClass} whitespace-nowrap font-semibold uppercase tracking-[0.1em] ${
            dark ? "text-amber-300/90" : "text-amber-700"
          }`}
        >
          Công an phường Tân Hưng
        </span>
        <span
          className={`${titleClass} mt-1 whitespace-nowrap font-black tracking-[0.12em] ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          CAPTANHUNG
        </span>
        <span
          className={`${lineClass} mt-1 whitespace-nowrap font-medium uppercase tracking-[0.08em] ${
            dark ? "text-cyan-300/80" : "text-cyan-700"
          }`}
        >
          Hệ thống kiểm tra quân số
        </span>
      </span>

      <img
        src="/brand/doan-logo.png"
        alt="Đoàn Thanh niên Cộng sản Hồ Chí Minh"
        width={238}
        height={260}
        className={`${logoClass} shrink-0 drop-shadow-[0_2px_10px_rgba(248,113,113,0.22)] transition-transform duration-300 group-hover:scale-105`}
      />
    </Link>
  );
}
