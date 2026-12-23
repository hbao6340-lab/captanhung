"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getJson } from "@/lib/api";
import { EVENT_STATUS_LABELS, labelOf } from "@/lib/labels";
import Brand from "@/components/Brand";

type Event = {
  id: string;
  eventCode: string;
  title: string;
  description: string | null;
  bannerImage: string | null;
  venueName: string | null;
  venueAddress: string | null;
  checkinStartAt: string;
  checkinEndAt: string;
  status: string;
  _count?: { attendance_records: number };
};

async function fetchEvents(search = ""): Promise<Event[]> {
  const res = await getJson<{ events: Event[] }>(
    `/api/events?search=${encodeURIComponent(search ?? "")}`
  );
  return res.events ?? [];
}

export default function Home({ searchParams }: { searchParams?: { [key: string]: string } }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const search = searchParams?.search ?? "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(false);
        const data = await fetchEvents(search);
        if (!cancelled) setEvents(data);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [search]);

  // Auto-refresh listings every 30 seconds
  useEffect(() => {
    const t = setInterval(() => {
      fetchEvents(search)
        .then((data) => setEvents(data))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(t);
  }, [search]);

  function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("search") ?? "").trim();
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("search", value);
    else url.searchParams.delete("search");
    window.location.href = url.toString();
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#050b18] text-slate-100">
      {/* Ambient digital background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_-8%,rgba(34,211,238,0.16),transparent_42%),radial-gradient(circle_at_88%_-4%,rgba(59,130,246,0.20),transparent_38%),radial-gradient(circle_at_50%_118%,rgba(14,165,233,0.12),transparent_55%)]" />
        <div className="digital-grid absolute inset-0 opacity-[0.16]" />
      </div>

      <header className="sticky top-0 z-30 border-b border-cyan-400/15 bg-[#050b18]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 py-3">
            <Brand theme="dark" />
            <a
              href="/admin-login"
              className="group inline-flex shrink-0 items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/5 px-3 py-2.5 text-sm font-semibold text-cyan-200 transition hover:border-cyan-300/60 hover:bg-cyan-400/10 hover:text-white sm:px-4"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
              <span className="hidden sm:inline">Đăng nhập quản trị</span>
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Hero */}
        <section className="relative mb-8 overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#0b1c34]/95 via-[#081426]/95 to-[#050e1c]/95 px-5 py-8 shadow-[0_0_90px_-35px_rgba(34,211,238,0.55)] sm:px-10 sm:py-12">
          <div aria-hidden className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <div aria-hidden className="absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-300" />
              </span>
              Điểm danh xác thực GPS
            </span>

            <h1 className="mt-5 text-3xl font-bold tracking-[0.12em] text-slate-200 sm:text-4xl lg:text-[2.75rem]">
              Sự kiện đang mở{" "}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
                điểm danh
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              Xem các sự kiện công khai và điểm danh bằng xác thực GPS. Quét mã QR tại sự kiện
              hoặc chọn một sự kiện bên dưới.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5 text-[11px] font-medium text-slate-300 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                Danh sách sự kiện trực tiếp
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                Xác thực GPS + ảnh
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.9)]" />
                Cổng quản trị bảo mật
              </span>
            </div>
          </div>
        </section>

        {/* Search + count */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={handleSearch} className="relative w-full sm:max-w-xl">
            <svg
              aria-hidden
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
            </svg>
            <input
              id="event-search"
              name="search"
              type="search"
              defaultValue={search}
              placeholder="Tìm sự kiện theo tên hoặc địa điểm…"
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] py-3 pl-11 pr-28 text-sm text-white placeholder:text-slate-500 outline-none ring-0 transition focus:border-cyan-400/50 focus:bg-white/[0.07] focus:ring-2 focus:ring-cyan-400/20"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-6px_rgba(34,211,238,0.8)] transition hover:from-cyan-400 hover:to-blue-500 sm:text-sm"
            >
              Tìm kiếm
            </button>
          </form>

          <p className="text-xs text-slate-500">
            {loading ? "Đang tải sự kiện…" : `${events.length} sự kiện`}
          </p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM10.29 3.86L1.82 18a1.5 1.5 0 001.29 2.25h17.78a1.5 1.5 0 001.29-2.25L13.71 3.86a1.5 1.5 0 00-2.58 0z" />
            </svg>
            <span>
              Không thể tải danh sách sự kiện. Vui lòng tải lại trang hoặc thử lại sau.
            </span>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]"
              />
            ))}
          </div>
        ) : events.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-20 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/5 text-cyan-300">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0V11.25A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
            </div>
            <p className="text-sm font-medium text-slate-300">
              Không tìm thấy sự kiện{search ? ` phù hợp với “${search}”` : ""}.
            </p>
            {search ? (
              <p className="mt-2 text-xs text-slate-500">Hãy thử điều chỉnh từ khóa tìm kiếm.</p>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Hãy quay lại sau — sự kiện mới sẽ được đăng tại đây.
              </p>
            )}
          </div>
        )}
      </main>

      <footer className="relative z-10 mt-auto border-t border-white/10 bg-[#040a14]/85 py-7">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 text-center">
          <div className="flex items-center gap-2.5 opacity-90">
            <img src="/brand/ca-emblem.png" alt="" className="h-7 w-auto" />
            <span className="text-[11px] font-bold tracking-[0.12em] text-slate-200">CÔNG AN PHƯỜNG TÂN HƯNG</span>
            <img src="/brand/doan-logo.png" alt="" className="h-7 w-auto" />
          </div>
          <p className="text-xs text-slate-400">
            Cảm hứng và Ý tưởng từ Thượng Uý Trần Tuấn Anh
            <br />
            Ứng dụng được phát triển bởi Tổ chuyển đổi số Phường Tân Hưng @ 2026
          </p>
        </div>
      </footer>
    </div>
  );
}

function EventCard({ event }: { event: Event }) {
  const canCheckIn = event.status === "OPEN";
  const statusLabel =
    event.status === "OPEN"
      ? "Đang mở điểm danh"
      : event.status === "UPCOMING"
        ? "Sắp diễn ra"
        : event.status === "CLOSED"
          ? "Đã đóng"
          : labelOf(EVENT_STATUS_LABELS, event.status);

  const statusClass = canCheckIn
    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300 shadow-[0_0_16px_-4px_rgba(52,211,153,0.6)]"
    : event.status === "UPCOMING"
      ? "border-amber-400/40 bg-amber-400/15 text-amber-300"
      : "border-white/15 bg-slate-900/70 text-slate-300";

  const starts = new Date(event.checkinStartAt).toLocaleString("vi-VN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const checkedIn = event._count?.attendance_records ?? 0;

  return (
    <Link
      href={`/event/${encodeURIComponent(event.eventCode)}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-white/[0.07] hover:shadow-[0_24px_60px_-24px_rgba(34,211,238,0.45)]"
    >
      <div className="relative h-44 overflow-hidden bg-slate-900">
        {event.bannerImage ? (
          <img
            src={event.bannerImage}
            alt=""
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_0%,rgba(34,211,238,0.18),transparent_60%)]">
            <div className="digital-grid absolute inset-0 opacity-30" />
            <svg className="relative h-10 w-10 text-cyan-400/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0V11.25A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050b18] via-[#050b18]/20 to-transparent" />
        <span
          className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide backdrop-blur ${statusClass}`}
        >
          {canCheckIn && <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />}
          {statusLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-bold leading-snug text-white transition group-hover:text-cyan-200">
          {event.title}
        </h3>
        {event.description && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {event.description}
          </p>
        )}

        <div className="mt-4 space-y-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <svg className="h-3.5 w-3.5 shrink-0 text-cyan-400/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
            </svg>
            <span className="truncate">{event.venueName ?? "Chưa xác định địa điểm"}</span>
          </div>
          <div className="flex items-center gap-2">
            <svg className="h-3.5 w-3.5 shrink-0 text-cyan-400/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="truncate">{starts}</span>
          </div>
          <div className="flex items-center gap-2">
            <svg className="h-3.5 w-3.5 shrink-0 text-cyan-400/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
            <span>
              {checkedIn} lượt điểm danh
            </span>
          </div>
        </div>

        <div className="mt-auto pt-5">
          <span
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              canCheckIn
                ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_24px_-8px_rgba(34,211,238,0.9)] group-hover:from-cyan-400 group-hover:to-blue-500"
                : "border border-white/10 bg-white/[0.04] text-slate-500"
            }`}
          >
            {canCheckIn ? "Điểm danh" : "Chưa mở"}
            {canCheckIn && (
              <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}
