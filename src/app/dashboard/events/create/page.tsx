"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import { postJson } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function CreateEventPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const [form, setForm] = useState({
    title: "",
    description: "",
    venue_name: "",
    venue_address: "",
    latitude: "",
    longitude: "",
    geofence_radius_meters: "100",
    checkin_start_at: "",
    checkin_end_at: "",
    checkout_start_at: "",
    checkout_end_at: "",
    timezone: "Asia/Ho_Chi_Minh",
    access_type: "PUBLIC",
    access_code: "",
    require_gps_checkin: "true",
    require_gps_checkout: "true",
    gps_accuracy_threshold_meters: "20",
    require_geofence: "true",
    require_checkout_evidence: "MANDATORY",
    allow_multiple_attendance: "false",
    max_attendance: "",
    bannerImage: "",
  });

  // datetime-local input returns "YYYY-MM-DDTHH:mm" — append timezone offset for ISO 8601
  function toIsoWithOffset(local: string | undefined): string | undefined {
    if (!local) return undefined;
    const tzOffset = "+07:00"; // Asia/Ho_Chi_Minh
    return local.endsWith("Z") || local.includes("+") || local.includes("-", 10)
      ? local
      : `${local}:00${tzOffset}`;
  }

  function handleBrowse() {
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    if (input) {
      input.click();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const payload = {
      ...form,
      latitude: form.latitude ? Number(form.latitude) : undefined,
      longitude: form.longitude ? Number(form.longitude) : undefined,
      geofence_radius_meters: Number(form.geofence_radius_meters || 100),
      gps_accuracy_threshold_meters: Number(form.gps_accuracy_threshold_meters || 20),
      require_gps_checkin: form.require_gps_checkin === "true",
      require_gps_checkout: form.require_gps_checkout === "true",
      require_geofence: form.require_geofence === "true",
      allow_multiple_attendance: form.allow_multiple_attendance === "true",
      max_attendance: form.max_attendance ? Number(form.max_attendance) : undefined,
      checkin_start_at: toIsoWithOffset(form.checkin_start_at),
      checkin_end_at: toIsoWithOffset(form.checkin_end_at),
      checkout_start_at: toIsoWithOffset(form.checkout_start_at),
      checkout_end_at: toIsoWithOffset(form.checkout_end_at),
    };
    try {
      const res = await postJson("/api/admin/events", payload);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (data.details ? "Dữ liệu không hợp lệ" : "Tạo sự kiện thất bại"));
        setLoading(false);
        return;
      }
      const data = await res.json();
      router.push(`/dashboard/events/${data.event.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tạo sự kiện thất bại");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Tạo sự kiện</h2>
        <p className="text-gray-600 mt-1">Thiết lập một sự kiện điểm danh mới.</p>
      </div>
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4 max-w-xl">
        <div className="space-y-3">
          <label className="text-sm font-medium text-gray-900">Tên sự kiện *</label>
          <input required value={form.title} onChange={e => setForm({...form, title: e.target.value})} className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
        </div>
        <div className="space-y-3">
          <label className="text-sm font-medium text-gray-900">Mô tả</label>
          <textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent" rows={3} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Tên địa điểm</label>
            <input value={form.venue_name} onChange={e => setForm({...form, venue_name: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Địa chỉ địa điểm</label>
            <input value={form.venue_address} onChange={e => setForm({...form, venue_address: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Vĩ độ</label>
            <input value={form.latitude} onChange={e => setForm({...form, latitude: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Kinh độ</label>
            <input value={form.longitude} onChange={e => setForm({...form, longitude: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Bán kính cho phép (grace) (m)</label>
            <input type="number" min={1} max={50000} value={form.geofence_radius_meters} onChange={e => setForm({...form, geofence_radius_meters: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
            <p className="text-xs text-gray-500">Người tham gia phải ở trong bán kính này (tính từ vị trí sự kiện) mới được điểm danh.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Bắt đầu điểm danh vào</label>
            <input type="datetime-local" required value={form.checkin_start_at} onChange={e => setForm({...form, checkin_start_at: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Kết thúc điểm danh vào</label>
            <input type="datetime-local" required value={form.checkin_end_at} onChange={e => setForm({...form, checkin_end_at: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Bắt đầu điểm danh ra</label>
            <input type="datetime-local" value={form.checkout_start_at} onChange={e => setForm({...form, checkout_start_at: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Kết thúc điểm danh ra</label>
            <input type="datetime-local" value={form.checkout_end_at} onChange={e => setForm({...form, checkout_end_at: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Ngưỡng sai số GPS (m)</label>
            <input value={form.gps_accuracy_threshold_meters} onChange={e => setForm({...form, gps_accuracy_threshold_meters: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Hình thức truy cập</label>
            <select value={form.access_type} onChange={e => setForm({...form, access_type: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2">
              <option value="PUBLIC">Công khai</option>
              <option value="ACCESS_CODE">Mã truy cập</option>
              <option value="LOGIN_REQUIRED">Yêu cầu đăng nhập</option>
            </select>
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Mã truy cập (nếu dùng mã truy cập)</label>
            <input value={form.access_code} onChange={e => setForm({...form, access_code: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_gps_checkin === "true"} onChange={e => setForm({...form, require_gps_checkin: e.target.checked ? "true" : "false"})} /> Yêu cầu GPS khi điểm danh vào</label>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_gps_checkout === "true"} onChange={e => setForm({...form, require_gps_checkout: e.target.checked ? "true" : "false"})} /> Yêu cầu GPS khi điểm danh ra</label>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_geofence === "true"} onChange={e => setForm({...form, require_geofence: e.target.checked ? "true" : "false"})} /> Yêu cầu vùng cho phép (grace)</label>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.require_checkout_evidence === "MANDATORY"} onChange={e => setForm({...form, require_checkout_evidence: e.target.checked ? "MANDATORY" : "NONE"})} /> Yêu cầu ảnh minh chứng điểm danh ra</label>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.allow_multiple_attendance === "true"} onChange={e => setForm({...form, allow_multiple_attendance: e.target.checked ? "true" : "false"})} /> Cho phép điểm danh nhiều lần</label>
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Số lượt tối đa</label>
            <input value={form.max_attendance} onChange={e => setForm({...form, max_attendance: e.target.value})} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900" />
          </div>
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Hình ảnhbanner</label>
            <div className="border rounded-md border-gray-300 p-4 cursor-pointer hover:border-cyan-500 transition-colors min-h-[200px] flex items-center justify-center relative" onClick={handleBrowse}>
              {form.bannerImage ? (
                <div>
                  <img
                    src={form.bannerImage}
                    alt="Banner preview"
                    className="max-w-full max-h-full object-contain border"
                  />
                  <p className="mt-2 text-xs text-gray-500">URL hiện tại</p>
                  <button
                    type="button"
                    className="absolute top-2 right-2 text-xs text-red-600 hover:text-red-800"
                    onClick={() => setForm({...form, bannerImage: ""})}
                  >
                    Xóa
                  </button>
                </div>
              ) : (
                <div>
                  <svg
                    className="h-24 w-24 text-gray-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M13 7H5a2 2 0 01-2-2V5a2 2 0 012-2h6a2 2 0 012 2v2M13 7v4" />
                  </svg>
                  <p className="mt-2 text-xs text-gray-500">Kéo và thả ảnh banner ở đây</p>
                  <p className="mt-1 text-xs text-gray-500">Hoặc <span className="underline cursor-pointer">chọn file</span></p>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (e: any) => {
                          setForm({...form, bannerImage: e.target!.result as string});
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        <button type="submit" disabled={loading} className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 disabled:opacity-60">
          {loading ? "Đang tạo…" : "Tạo sự kiện"}
        </button>
      </form>
    </div>
  );
}
