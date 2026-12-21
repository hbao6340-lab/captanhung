"use client";

import { notFound } from "next/navigation";
import { useEffect, useState, use } from "react";
import { EVENT_STATUS_LABELS, labelOf } from "@/lib/labels";

type CustomField = {
  id: string;
  fieldName: string;
  fieldType: string;
  required: boolean;
  options: string | null;
  sortOrder: number;
};

type EventConfig = {
  id: string;
  eventCode: string;
  title: string;
  description: string | null;
  venueName: string | null;
  venueAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  geofenceRadiusMeters: number;
  checkinStartAt: string;
  checkinEndAt: string;
  checkoutStartAt: string | null;
  checkoutEndAt: string | null;
  timezone: string;
  status: string;
  accessType: string;
  requireGpsCheckin: boolean;
  requireGpsCheckout: boolean;
  gpsAccuracyThresholdMeters: number;
  requireGeofence: boolean;
  requireCheckoutEvidence: string;
  allowMultipleAttendance: boolean;
  maxAttendance: number | null;
  custom_fields: CustomField[];
};

type Stage =
  | "info"
  | "checkin-gps"
  | "checkin-confirm"
  | "attending"
  | "checkout-gps"
  | "checkout-photo"
  | "complete"
  | "error";

export default function EventPage({ params }: { params: Promise<{ code: string }> }) {
  const [event, setEvent] = useState<EventConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [serverTime, setServerTime] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("info");
  const [stageStatus, setStageStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [stageMessage, setStageMessage] = useState<string>("");
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [gps, setGps] = useState<{ lat: number; lon: number; acc: number; ts: string } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<{ status: string; checkin_at: string | null; checkout_at: string | null } | null>(null);

  const { code } = use(params);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/events/${encodeURIComponent(code)}`, { cache: "no-store" });
        if (res.status === 404) { notFound(); return; }
        if (!res.ok) throw new Error("Không thể tải sự kiện");
        const data = await res.json();
        if (!data.event) { notFound(); return; }
        setEvent(data.event);
        setServerTime(data.serverTime);
        // If there's an existing attendance reference stored locally for this event, restore stage
        const storedRef = sessionStorage.getItem(`cap_attendance_ref_${code}`);
        if (storedRef) {
          setReference(storedRef);
          try {
            const ar = await fetch(`/api/attendance/${encodeURIComponent(storedRef)}`, { cache: "no-store" });
            if (ar.ok) {
              const rec = (await ar.json()).record;
              setAttendance({ status: rec.attendanceStatus, checkin_at: rec.checkinAt, checkout_at: rec.checkoutAt });
              setStage(rec.attendanceStatus === "COMPLETED" ? "complete" : rec.attendanceStatus === "CHECKED_IN" ? "attending" : "info");
            }
          } catch { /* ignore */ }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Lỗi không xác định");
      } finally {
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [code]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f3f4f6] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin"></div>
          <p className="text-gray-600">Đang tải sự kiện…</p>
        </div>
      </div>
    );
  }
  if (error || !event) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6]">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <a href="/" className="text-indigo-600 hover:text-indigo-800 text-sm">&larr; Quay lại danh sách sự kiện</a>
          <span className="text-xs text-gray-400">/</span>
          <h1 className="text-lg font-bold text-gray-900 flex-1 truncate">{event.title}</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-6">
        {/* Event info card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900 mb-1">{event.title}</h2>
          <p className="text-gray-600 text-sm mb-4">{event.description ?? "Không có mô tả."}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-gray-600">
            <div><span className="font-medium text-gray-900">Địa điểm</span><br />{event.venueName ?? "—"}</div>
            <div><span className="font-medium text-gray-900">Điểm danh vào</span><br />{new Date(event.checkinStartAt).toLocaleString()} – {new Date(event.checkinEndAt).toLocaleString()}</div>
            {event.checkoutStartAt && event.checkoutEndAt && (
              <div><span className="font-medium text-gray-900">Điểm danh ra</span><br />{new Date(event.checkoutStartAt).toLocaleString()} – {new Date(event.checkoutEndAt).toLocaleString()}</div>
            )}
            <div><span className="font-medium text-gray-900">Trạng thái</span><br />
              <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${event.status === "OPEN" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                {labelOf(EVENT_STATUS_LABELS, event.status)}
              </span>
            </div>
          </div>
        </div>

        {/* Attendance flow */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            {[ "info", "checkin-gps", "attending", "checkout-gps", "checkout-photo", "complete" ].map((s, i) => {
              const active = stage === s;
              const done = ["info","checkin-gps","checkin-confirm","attending","checkout-gps","checkout-photo","complete"].indexOf(s) < ["info","checkin-gps","checkin-confirm","attending","checkout-gps","checkout-photo","complete"].indexOf(stage);
              return (
                <div key={s} className="flex flex-col items-center gap-1 relative z-0">
                  <span className={`w-2 h-2 rounded-full transition ${active ? "bg-indigo-600" : done ? "bg-green-500" : "bg-gray-300"}`}></span>
                  <span className={`text-xs font-medium transition ${active ? "text-indigo-700" : done ? "text-green-600" : "text-gray-400"}`}>
                    {s === "info" ? "Thông tin" : s === "checkin-gps" ? "Điểm danh vào GPS" : s === "attending" ? "Đang tham dự" : s === "checkout-gps" ? "Điểm danh ra GPS" : s === "checkout-photo" ? "Ảnh" : "Hoàn tất"}
                  </span>
                </div>
              );
            })}
          </div>

          <AttendingState reference={reference} attendance={attendance} event={event} setStage={setStage} />
        </div>
      </div>
    </div>
  );
}

function AttendingState({ reference, attendance, event, setStage }: { reference: string | null; attendance: { status: string; checkin_at: string | null; checkout_at: string | null } | null; event: EventConfig | null; setStage: (stage: Stage) => void }) {
  const hasCheckedIn = attendance?.checkin_at ? true : false;

  return (
    <div className="text-center py-10">
      {hasCheckedIn ? (
        <div>
          <h3 className="text-lg font-bold text-gray-900 mb-2">Đã điểm danh vào</h3>
          <p className="text-gray-600 mb-6">Bạn đang trong trạng thái đã điểm danh vào. Mã tham chiếu: <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{reference}</span></p>
          {attendance?.checkin_at && (
            <div className="text-sm text-gray-500 mb-6">Đã điểm danh vào lúc {new Date(attendance.checkin_at).toLocaleString("vi-VN")}</div>
          )}
          {event?.checkoutStartAt && event?.checkoutEndAt && (
            <div className="mb-6">
              <p className="text-sm text-gray-600">Thời gian điểm danh ra: {new Date(event.checkoutStartAt).toLocaleString("vi-VN")} – {new Date(event.checkoutEndAt).toLocaleString("vi-VN")}</p>
              <button
                onClick={() => setStage("checkout-gps")}
                disabled={event ? (new Date() < new Date(event.checkoutStartAt) || new Date() > new Date(event.checkoutEndAt)) : undefined}
                className="w-full rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700 focus:outline-none disabled:opacity-50"
              >
                {event ? (new Date() < new Date(event.checkoutStartAt) ? "Chưa đến giờ điểm danh ra" : new Date() > new Date(event.checkoutEndAt) ? "Đã hết giờ điểm danh ra" : "Điểm danh ra") : ""}
              </button>
            </div>
          )}
          {event && (
            <button
              onClick={() => {}}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none"
              disabled
            >
              Điểm danh ra (mở vào giờ điểm danh ra)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Chưa điểm danh vào</h3>
          <p className="text-gray-600 mb-6">Bạn chưa điểm danh vào. Vui lòng xác thực vị trí GPS để tiếp tục.</p>
          <div className="mb-6">
            <p className="text-sm text-gray-600">Thời gian điểm danh vào: {event?.checkinStartAt ? new Date(event.checkinStartAt).toLocaleString("vi-VN") : ""} – {event?.checkinEndAt ? new Date(event.checkinEndAt).toLocaleString("vi-VN") : ""}</p>
            <button
              onClick={() => setStage("checkin-gps")}
              disabled={event && event.checkinStartAt && event.checkinEndAt ? (new Date() < new Date(event.checkinStartAt) || new Date() > new Date(event.checkinEndAt)) : undefined}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none disabled:opacity-50"
            >
              {event && event.checkinStartAt && event.checkinEndAt ? (new Date() < new Date(event.checkinStartAt) ? "Chưa đến giờ điểm danh vào" : new Date() > new Date(event.checkinEndAt) ? "Đã hết giờ điểm danh vào" : "Điểm danh vào") : "Điểm danh vào"}
            </button>
          </div>
          <button
            onClick={() => {}}
            className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none"
            disabled
          >
            Điểm danh vào (mở vào giờ điểm danh vào)
          </button>
        </div>
      )}
    </div>
  );
}