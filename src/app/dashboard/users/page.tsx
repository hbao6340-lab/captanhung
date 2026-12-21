"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { USER_STATUS_LABELS, labelOf } from "@/lib/labels";

type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: string;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  userRoles: Array<{ role: { name: string } }>;
};

async function fetchUsers() {
  const res = await fetch("/api/admin/users", { cache: "no-store" });
  if (!res.ok) throw new Error("Không thể tải danh sách quản trị viên");
  return res.json();
}

async function updateUserStatus(id: string, status: string) {
  const res = await fetch(`/api/admin/users/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Không thể cập nhật người dùng");
  return res.json();
}

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchUsers();
        setUsers(data.users ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Không thể tải danh sách quản trị viên");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="py-10 text-center text-gray-500">Đang tải danh sách quản trị viên…</div>;
  if (error) return <div className="py-10 text-center text-red-600">{error}</div>;

  const statusColor = (s: string) => {
    switch (s) {
      case "active": return "bg-green-100 text-green-700";
      case "suspended": return "bg-yellow-100 text-yellow-700";
      case "disabled": return "bg-red-100 text-red-700";
      default: return "bg-gray-100 text-gray-600";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Quản lý quản trị viên</h2>
        <p className="text-gray-600 mt-1">Quản lý tài khoản quản trị, vai trò và quyền.</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Họ tên</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Email</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Vai trò</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Trạng thái</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Đăng nhập gần nhất</th>
              <th className="px-4 py-3 text-right text-gray-500 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {users.length > 0 ? (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 text-gray-800">{u.fullName}</td>
                  <td className="px-4 py-3 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.userRoles.map((ur) => ur.role.name).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${statusColor(u.status)}`}>
                      {labelOf(USER_STATUS_LABELS, u.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("vi-VN") : "Chưa từng"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <select
                        value={u.status}
                        onChange={(e) => {
                          setSaving(u.id);
                          updateUserStatus(u.id, e.target.value)
                            .then(() => { setSaving(null); })
                            .catch(() => { setSaving(null); alert("Không thể cập nhật trạng thái"); });
                        }}
                        disabled={saving === u.id}
                        className="text-xs rounded-md border border-gray-300 px-2 py-1 bg-white"
                      >
                        <option value="active">Đang hoạt động</option>
                        <option value="suspended">Tạm khóa</option>
                        <option value="disabled">Vô hiệu hóa</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">Không tìm thấy người dùng.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
