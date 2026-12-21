"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";

type Role = { id: string; name: string; description: string | null };
type Permission = { id: string; name: string; description: string | null };

async function fetchRoles() {
  const res = await fetch("/api/admin/roles", { cache: "no-store" });
  if (!res.ok) throw new Error("Không thể tải vai trò");
  return res.json();
}

async function fetchPermissions() {
  const res = await fetch("/api/admin/permissions", { cache: "no-store" });
  if (!res.ok) throw new Error("Không thể tải quyền");
  return res.json();
}

export default function SettingsPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [r, p] = await Promise.all([fetchRoles(), fetchPermissions()]);
        setRoles(r.roles ?? []);
        setPermissions(p.permissions ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Không thể tải cài đặt");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="py-10 text-center text-gray-500">Đang tải cài đặt…</div>;
  if (error) return <div className="py-10 text-center text-red-600">{error}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Cài đặt</h2>
        <p className="text-gray-600 mt-1">Cấu hình vai trò, quyền và cài đặt hệ thống.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-gray-900 mb-4">Vai trò</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-gray-500 font-medium">Vai trò</th>
                    <th className="px-4 py-3 text-left text-gray-500 font-medium">Mô tả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {roles.length > 0 ? (
                    roles.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 text-gray-900 font-medium">{r.name}</td>
                        <td className="px-4 py-3 text-gray-600">{r.description ?? "—"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={2} className="px-4 py-8 text-center text-gray-500">Không có vai trò.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-gray-900 mb-4">Quyền</h3>
            <div className="space-y-2">
              {permissions.length > 0 ? (
                permissions.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <span className="text-sm text-gray-800">{p.name}</span>
                    <span className="text-xs text-gray-500">{p.description ?? "—"}</span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">Không có quyền.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-gray-900 mb-4">Môi trường</h3>
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Môi trường Node</span>
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">sản xuất</span>
              </div>
              <div className="flex justify-between">
                <span>URL ứng dụng</span>
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded truncate max-w-xs">https://captanhung.vercel.app</span>
              </div>
            </div>
          </div>

          <div className="bg-amber-50 rounded-xl border border-amber-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-amber-800 mb-3">Lưu ý bảo mật</h3>
            <ul className="text-sm text-amber-700 space-y-2 list-disc list-inside">
              <li>Định kỳ thay đổi <code className="font-mono text-xs bg-amber-100 px-1">ACCESS_TOKEN_SECRET</code> và <code className="font-mono text-xs bg-amber-100 px-1">REFRESH_TOKEN_SECRET</code>.</li>
              <li>Đổi mật khẩu quản trị mặc định ngay sau lần đăng nhập đầu tiên.</li>
              <li>Hạn chế truy cập quản trị theo IP tại lớp ingress/proxy nếu cần.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
