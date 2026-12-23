"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { postJson } from "@/lib/api";
import Brand from "@/components/Brand";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await postJson("/api/auth/login", { email, password });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Đăng nhập thất bại");
        setLoading(false);
        return;
      }
      await res.json();
      const next = new URL(window.location.href).searchParams.get("next") || "/dashboard";
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050b18] px-4 py-10 text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(34,211,238,0.16),transparent_42%),radial-gradient(circle_at_85%_10%,rgba(59,130,246,0.2),transparent_40%),radial-gradient(circle_at_50%_115%,rgba(14,165,233,0.12),transparent_55%)]" />
        <div className="digital-grid absolute inset-0 opacity-20" />
      </div>

      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#071226]/85 p-7 shadow-[0_0_90px_-30px_rgba(34,211,238,0.45)] backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Brand href="/" theme="dark" />
          <div>
            <h1 className="text-lg font-bold text-white">Đăng nhập quản trị</h1>
            <p className="mt-1 text-xs text-slate-400">
              Hệ thống kiểm tra quân số — Công an phường Tân Hưng
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Địa chỉ email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/60 focus:bg-white/[0.07] focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/60 focus:bg-white/[0.07] focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_28px_-8px_rgba(34,211,238,0.9)] transition hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
          >
            {loading ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-500">
          Mặc định: admin@captanhung.local / Admin@123456 (hãy đổi khi triển khai thật)
        </p>

        <p className="mt-4 border-t border-white/10 pt-4 text-center text-[11px] text-slate-500">
          Cảm hứng và Ý tưởng từ Thượng Uý Trần Tuấn Anh
          <br />
          Ứng dụng được phát triển bởi Tổ chuyển đổi số Phường Tân Hưng @ 2026
        </p>
      </div>
    </div>
  );
}
