import Link from "next/link";

type BrandProps = {
  href?: string;
  theme?: "dark" | "light";
  compact?: boolean;
};

/**
 * Shared brand lockup: Công an hiệu + agency name + Đoàn logo.
 * Used on the public portal, admin dashboard header and login screen.
 */
export default function Brand({ href = "/", theme = "dark", compact = false }: BrandProps) {
  const dark = theme === "dark";

  const logoClass = compact ? "h-7 w-auto sm:h-10" : "h-8 w-auto sm:h-12 md:h-14";
  const titleClass = compact
    ? "text-[11px] sm:text-base md:text-lg tracking-[0.04em] sm:tracking-[0.08em]"
    : "text-[13px] sm:text-lg md:text-2xl tracking-[0.05em] sm:tracking-[0.08em]";
  const lineClass = compact ? "text-[6px] sm:text-[8px]" : "text-[7px] sm:text-[9px] md:text-[10px]";

  return (
    <Link
      href={href}
      aria-label="Công an phường Tân Hưng — Hệ thống kiểm tra quân số"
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
          className={`${titleClass} whitespace-nowrap font-black uppercase ${
            dark ? "text-white" : "text-slate-900"
          }`}
        >
          CÔNG AN PHƯỜNG{" "}
          <br className="sm:hidden" />
          TÂN HƯNG
        </span>
        <span
          className={`${lineClass} mt-1.5 whitespace-nowrap font-medium uppercase tracking-[0.08em] ${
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
