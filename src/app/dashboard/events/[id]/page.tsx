"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ATTENDANCE_STATUS_LABELS, EVENT_STATUS_LABELS, EVIDENCE_REVIEW_STATUS_LABELS, labelOf } from "@/lib/labels";

type RecordRow = {
  id: string;
  attendanceReference: string;
  participantName: string;
  participantPhone: string;
  attendanceStatus: string;
  checkinAt: string | null;
  checkoutAt: string | null;
  checkinLatitude: number | null;
  checkinLongitude: number | null;
  checkinAccuracy: number | null;
  checkinVerificationStatus: string;
  checkoutLatitude: number | null;
  checkoutLongitude: number | null;
  checkoutAccuracy: number | null;
  checkoutVerificationStatus: string;
  evidence: Array<{ id: string; stage: string; storageKey: string; originalFilename: string | null; mimeType: string | null; uploadedAt: string; reviewStatus: string }>;
};

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [event, setEvent] = useState<any>(null);
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [graceRadius, setGraceRadius] = useState("100");
  const [gpsAccuracy, setGpsAccuracy] = useState("20");
  const [requireGeofence, setRequireGeofence] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [evRes, recRes] = await Promise.all([
          fetch(`/api/admin/events/${id}`, { cache: "no-store" }),
          fetch(`/api/admin/events/${id}/attendance`, { cache: "no-store" }),
        ]);
        if (evRes.ok) {
          const data = await evRes.json();
          setEvent(data);
          if (data.event?.geofenceRadiusMeters != null) setGraceRadius(String(data.event.geofenceRadiusMeters));
          if (data.event?.gpsAccuracyThresholdMeters != null) setGpsAccuracy(String(data.event.gpsAccuracyThresholdMeters));
          if (typeof data.event?.requireGeofence === "boolean") setRequireGeofence(data.event.requireGeofence);
        }
        if (recRes.ok) {
          const data = await recRes.json();
          setRecords(data.records ?? []);
        }
      } catch { /* ignore */ } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMessage(null);
    setSettingsError(null);
    const radius = Number(graceRadius);
    const accuracy = Number(gpsAccuracy);
    if (!Number.isFinite(radius) || radius <= 0) {
      setSettingsError("Bán kính cho phép (grace) phải là số dương.");
      return;
    }
    if (!Number.isFinite(accuracy) || accuracy <= 0) {
      setSettingsError("Ngưỡng sai số GPS phải là số dương.");
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/admin/events/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          geofence_radius_meters: Math.round(radius),
          gps_accuracy_threshold_meters: Math.round(accuracy),
          require_geofence: requireGeofence,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSettingsError(data.error || "Không thể cập nhật cấu hình GPS.");
        return;
      }
      if (data.event) {
        setEvent((prev: any) => (prev ? { ...prev, event: { ...prev.event, ...data.event } } : prev));
      }
      setSettingsMessage("Đã cập nhật cấu hình GPS.");
    } catch {
      setSettingsError("Không thể kết nối máy chủ.");
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) return <div className="py-8 text-center text-gray-500">Đang tải…</div>;
  if (!event) return <div className="py-8 text-center text-red-600">Không tìm thấy sự kiện.</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <Link href="/dashboard/events" className="text-sm text-gray-600 hover:underline mb-2 block">&larr; Quay lại danh sách sự kiện</Link>
          <h2 className="text-2xl font-bold text-gray-900">{event.event.title}</h2>
          <p className="text-gray-600 mt-1">
            {event.event.eventCode} &mdash; {event.event.status === "CANCELLED" ? "Đã lưu trữ" : labelOf(EVENT_STATUS_LABELS, event.event.status)}
          </p>
        </div>
        <Link href="/dashboard/attendance" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-white font-semibold hover:bg-indigo-700">Bảng điểm danh đầy đủ</Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h3 className="text-base font-bold text-gray-900 mb-1">Cấu hình GPS & bán kính cho phép (grace)</h3>
        <p className="text-sm text-gray-600 mb-4">
          Người tham gia phải ở trong bán kính grace (tính từ tọa độ sự kiện) và có sai số GPS không vượt ngưỡng mới được điểm danh vào/ra.
        </p>
        {settingsMessage && (
          <div className="mb-3 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{settingsMessage}</div>
        )}
        {settingsError && (
          <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{settingsError}</div>
        )}
        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-900">Bán kính cho phép (grace) (m)</label>
            <input
              type="number"
              min={1}
              max={50000}
              value={graceRadius}
              onChange={(e) => setGraceRadius(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-900">Ngưỡng sai số GPS (m)</label>
            <input
              type="number"
              min={1}
              max={1000}
              value={gpsAccuracy}
              onChange={(e) => setGpsAccuracy(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-gray-800">
              <input
                type="checkbox"
                checked={requireGeofence}
                onChange={(e) => setRequireGeofence(e.target.checked)}
              />
              Yêu cầu vùng cho phép
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-white font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingSettings ? "Đang lưu…" : "Lưu cấu hình"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Người tham gia</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Mã tham chiếu</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Trạng thái</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Điểm danh vào</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Điểm danh ra</th>
              <th className="px-4 py-3 text-left text-gray-500 font-medium">Minh chứng</th>
            </tr>
          </thead>
          <tbody>
            {records.length > 0 ? (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-gray-800">{r.participantName}</td>
                  <td className="px-4 py-3 text-gray-900 font-mono text-xs">{r.attendanceReference}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${r.attendanceStatus === "COMPLETED" ? "bg-green-100 text-green-700" : r.attendanceStatus === "CHECKED_IN" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"}`}>
                      {labelOf(ATTENDANCE_STATUS_LABELS, r.attendanceStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.checkinAt ? <span>{new Date(r.checkinAt).toLocaleTimeString("vi-VN", {hour:"2-digit",minute:"2-digit"})}</span> : "—"}
                    <div className="text-xs text-gray-400 mt-1">Sai số: {r.checkinAccuracy?.toFixed(1)} m</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.checkoutAt ? <span>{new Date(r.checkoutAt).toLocaleTimeString("vi-VN", {hour:"2-digit",minute:"2-digit"})}</span> : "—"}
                    <div className="text-xs text-gray-400 mt-1">Sai số: {r.checkoutAccuracy?.toFixed(1)} m</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.evidence.length > 0 ? r.evidence.map((e, i) => (
                      <div key={i} className="text-xs">
                        {e.originalFilename} ({labelOf(EVIDENCE_REVIEW_STATUS_LABELS, e.reviewStatus)})
                      </div>
                    )) : "—"}
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">Chưa có bản ghi điểm danh.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
