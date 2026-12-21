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

  // If event closed, show event-ended page
  if (["CLOSED", "CANCELLED", "COMPLETED"].includes(event.status)) {
    return (
      <div className="min-h-screen bg-[#f3f4f6] py-12 px-4">
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <span>🏁</span>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Sự kiện đã kết thúc</h2>
          <p className="text-gray-600 mb-6">{event.title} không còn mở để điểm danh.</p>
          <a href="/" className="text-indigo-600 hover:underline text-sm">Xem các sự kiện khác</a>
        </div>
      </div>
    );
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

          {stageMessage && (
            <div className={`mb-4 p-3 rounded-lg text-sm font-medium ${stageStatus === "error" ? "bg-red-50 border border-red-200 text-red-700" : stageStatus === "success" ? "bg-green-50 border border-green-200 text-green-700" : "bg-blue-50 border border-blue-200 text-blue-700"}`}>
              {stageMessage}
            </div>
          )}
          {gpsError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-medium">{gpsError}</div>
          )}

          {stage === "info" && <ParticipantInfoForm event={event} onNext={setFormData} onProceed={() => setStage("checkin-gps")} />}
          {stage === "checkin-gps" && (
            <GpsCapture
              event={event}
              onCapture={(g) => {
                setGps(g);
                setGpsError(null);
                setStageStatus("idle");
                setStageMessage("");
                setStage("checkin-confirm");
              }}
              onError={setGpsError}
              onLoading={s => setStageStatus(s ? "loading" : "idle")}
            />
          )}
          {stage === "checkin-confirm" && (
            <CheckinConfirm
              event={event}
              formData={formData}
              gps={gps}
              onSubmit={handleCheckIn}
              submitting={stageStatus === "loading"}
              onRetake={() => {
                setGps(null);
                setGpsError(null);
                setStageStatus("idle");
                setStageMessage("");
                setStage("checkin-gps");
              }}
            />
          )}
          {stage === "attending" && <AttendingState reference={reference} attendance={attendance} />}
          {stage === "checkout-gps" && (
            <GpsCapture
              event={event}
              onCapture={(g) => {
                setGps(g);
                setGpsError(null);
                setStageStatus("idle");
                setStageMessage("");
                setStage("checkout-photo");
              }}
              onError={setGpsError}
              onLoading={s => setStageStatus(s ? "loading" : "idle")}
            />
          )}
          {stage === "checkout-photo" && (
            <PhotoCapture onPhoto={setPhoto} onPreview={setPhotoPreview} onSubmit={handleCheckOut} />
          )}
          {stage === "complete" && <CompleteState attendance={attendance} reference={reference} />}
        </div>
      </div>
    </div>
  );

  async function handleCheckIn() {
    if (!gps || !event) return;
    setStageStatus("loading");
    setStageMessage("");
    try {
      const payload: any = {
        participant_name: formData.participant_name ?? "",
        participant_phone: formData.participant_phone ?? "",
        participant_identifier: formData.participant_identifier ?? undefined,
        participant_organization: formData.participant_organization ?? undefined,
        participant_category: formData.participant_category ?? undefined,
        latitude: gps.lat,
        longitude: gps.lon,
        accuracy: gps.acc,
        gps_timestamp: gps.ts,
        custom_fields: {},
      };
      for (const f of event.custom_fields) {
        payload.custom_fields[f.id] = formData[f.id] ?? "";
      }
      const res = await fetch(`/api/events/${encodeURIComponent(event.eventCode)}/check-in`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStageStatus("error");
        const detailText = Array.isArray(data.details)
          ? data.details.filter(Boolean).join(" ")
          : data.details && typeof data.details === "object"
            ? Object.values(data.details).flat().filter(Boolean).join(" ")
            : "";
        setStageMessage(detailText ? `${data.error || "Điểm danh vào thất bại"}: ${detailText}` : data.error || "Điểm danh vào thất bại");
        setGps(null);
        setStage("checkin-gps");
        return;
      }
      setReference(data.attendance_reference);
      sessionStorage.setItem(`cap_attendance_ref_${event.eventCode}`, data.attendance_reference);
      setAttendance({ status: data.attendance_status, checkin_at: data.checkin_at, checkout_at: null });
      setStageStatus("success");
      setStageMessage("Điểm danh vào thành công!");
      setStage("attending");
    } catch (e) {
      setStageStatus("error");
      setStageMessage(e instanceof Error ? e.message : "Điểm danh vào thất bại");
      setGps(null);
      setStage("checkin-gps");
    }
  }

  async function handleCheckOut() {
    if (!gps || !reference) return;
    setStageStatus("loading");
    setStageMessage("");
    const formData2 = new FormData();
    formData2.append("attendance_reference", reference);
    formData2.append("latitude", String(gps.lat));
    formData2.append("longitude", String(gps.lon));
    formData2.append("accuracy", String(gps.acc));
    formData2.append("gps_timestamp", gps.ts);
    if (photo) formData2.append("evidence", photo);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(event!.eventCode)}/check-out`, {
        method: "POST",
        body: formData2,
      });
      const data = await res.json();
      if (!res.ok) {
        setStageStatus("error");
        setStageMessage(data.error || "Điểm danh ra thất bại");
        setGps(null);
        setStage("checkout-gps");
        return;
      }
      setAttendance({ status: data.attendance_status, checkin_at: attendance?.checkin_at ?? null, checkout_at: data.checkout_at });
      setStageStatus("success");
      setStageMessage("Điểm danh ra thành công!");
      setStage("complete");
    } catch (e) {
      setStageStatus("error");
      setStageMessage(e instanceof Error ? e.message : "Điểm danh ra thất bại");
      setGps(null);
      setStage("checkout-gps");
    }
  }
}

function ParticipantInfoForm({ event, onNext, onProceed }: { event: EventConfig; onNext: (d: Record<string,string>) => void; onProceed: () => void }) {
  const [data, setData] = useState<Record<string,string>>({});
  return (
    <div>
      <h3 className="text-base font-bold text-gray-900 mb-4">Thông tin người tham gia</h3>
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Họ và tên" name="participant_name" required value={data.participant_name ?? ""} onChange={(e) => setData({ ...data, participant_name: e.target.value })} />
          <Field label="Số điện thoại" name="participant_phone" type="tel" required value={data.participant_phone ?? ""} onChange={(e) => setData({ ...data, participant_phone: e.target.value })} />
        </div>
        <Field label="Cơ quan / đơn vị" name="participant_organization" value={data.participant_organization ?? ""} onChange={(e) => setData({ ...data, participant_organization: e.target.value })} />
        <Field label="Nhóm người tham gia" name="participant_category" value={data.participant_category ?? ""} onChange={(e) => setData({ ...data, participant_category: e.target.value })} />
        <Field label="Số CCCD / mã định danh" name="participant_identifier" value={data.participant_identifier ?? ""} onChange={(e) => setData({ ...data, participant_identifier: e.target.value })} />
        {event.custom_fields.map((f) => (
          <Field key={f.id} label={f.fieldName + (f.required ? " *" : "")} name={f.id} required={f.required} value={data[f.id] ?? ""} onChange={(e) => setData({ ...data, [f.id]: e.target.value })} />
        ))}
      </div>
      <div className="mt-6">
        <button
          onClick={() => {
            // basic required check
            const missing = event.custom_fields.filter(f => f.required && !data[f.id]).length;
            if (!data.participant_name || !data.participant_phone || missing > 0) {
              alert("Vui lòng điền đầy đủ các trường bắt buộc.");
              return;
            }
            onNext(data);
            onProceed();
          }}
          className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none"
        >
          Tiếp tục điểm danh GPS
        </button>
      </div>
    </div>
  );
}

function Field({ label, name, type = "text", required = false, value, onChange }: { label: string; name: string; type?: string; required?: boolean; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-gray-700 flex items-center gap-1">{label}{required ? " <span className='text-red-500'>*</span>" : null}</label>
      <input type={type} name={name} value={value} onChange={onChange} className="rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" required={required} />
    </div>
  );
}

function GpsCapture({ event, onCapture, onError, onLoading }: { event: EventConfig; onCapture: (g: { lat: number; lon: number; acc: number; ts: string }) => void; onError: (m: string | null) => void; onLoading: (l: boolean) => void }) {
  const [buttonBusy, setButtonBusy] = useState(false);

  function capture() {
    if (buttonBusy) return;
    setButtonBusy(true);
    onLoading(true);
    onError(null);

    if (!("geolocation" in navigator)) {
      onError("Trình duyệt này không hỗ trợ định vị.");
      setButtonBusy(false);
      onLoading(false);
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          // Fall back to the device clock if the browser reports no timestamp.
          const stamp = Number.isFinite(pos.timestamp) && pos.timestamp > 0 ? new Date(pos.timestamp) : new Date();
          setButtonBusy(false);
          onLoading(false);
          onCapture({ lat: latitude, lon: longitude, acc: accuracy, ts: stamp.toISOString() });
        },
        (err) => {
          let msg = "Không thể lấy vị trí GPS.";
          if (err.code === 1) msg = "Quyền truy cập vị trí bị từ chối. Vui lòng cho phép trang web truy cập vị trí trong cài đặt trình duyệt và thử lại.";
          else if (err.code === 2) msg = "Không có vị trí khả dụng. Vui lòng bật dịch vụ định vị/GPS trên thiết bị và thử lại.";
          else if (err.code === 3) msg = "Yêu cầu vị trí đã hết thời gian chờ. Vui lòng di chuyển đến nơi thoáng hơn và thử lại.";
          onError(msg);
          setButtonBusy(false);
          onLoading(false);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
      );
    } catch {
      onError("Không thể yêu cầu vị trí của bạn. Vui lòng thử lại.");
      setButtonBusy(false);
      onLoading(false);
    }
  }

  return (
    <div>
      <h3 className="text-base font-bold text-gray-900 mb-4">Xác thực GPS</h3>
      <p className="text-sm text-gray-600 mb-4">Chúng tôi cần vị trí hiện tại của bạn để xác thực điểm danh tại {event.venueName ?? "địa điểm sự kiện"}.</p>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={buttonBusy}
          onClick={capture}
          className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50 focus:outline-none flex items-center justify-center gap-2"
        >
          {buttonBusy ? <span className="flex items-center gap-2"><span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> Đang định vị…</span> : "Lấy vị trí GPS"}
        </button>
        <p className="text-xs text-gray-500">Yêu cầu GPS độ chính xác cao. Hãy cho phép trình duyệt truy cập vị trí khi được nhắc; sau khi lấy vị trí, bạn sẽ thấy tọa độ và có thể xác nhận.</p>
      </div>
    </div>
  );
}

function CheckinConfirm({ event, formData, gps, onSubmit, onRetake, submitting }: { event: EventConfig; formData: Record<string,string>; gps: { lat: number; lon: number; acc: number; ts: string } | null; onSubmit: () => void; onRetake: () => void; submitting: boolean }) {
  const accuracyTooLow = !!gps && gps.acc > event.gpsAccuracyThresholdMeters;
  return (
    <div>
      <h3 className="text-base font-bold text-gray-900 mb-4">Xác nhận vị trí điểm danh</h3>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-gray-600">Tọa độ đã lấy</span>
          <span className="font-medium text-right font-mono">
            {gps ? `${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}` : "Chưa lấy được vị trí"}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-gray-600">Độ chính xác</span>
          <span className={`font-medium text-right ${accuracyTooLow ? "text-red-600" : ""}`}>
            {gps ? `${gps.acc.toFixed(1)} m` : "—"} (yêu cầu ≤ {event.gpsAccuracyThresholdMeters} m)
          </span>
        </div>
        <div className="flex justify-between gap-4"><span className="text-gray-600">Họ tên</span><span className="font-medium text-right">{formData.participant_name}</span></div>
      </div>
      {accuracyTooLow && (
        <div className="mt-4 p-3 rounded-lg bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs font-medium">
          Độ chính xác GPS quá thấp để điểm danh. Hãy di chuyển đến nơi thoáng hơn và lấy lại vị trí.
        </div>
      )}
      <div className="mt-6">
        <button
          type="button"
          disabled={!gps || submitting || accuracyTooLow}
          onClick={onSubmit}
          className="w-full rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700 focus:outline-none disabled:opacity-50"
        >
          {submitting ? "Đang điểm danh…" : "Xác nhận điểm danh"}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onRetake}
          className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none disabled:opacity-50"
        >
          Lấy lại vị trí
        </button>
      </div>
    </div>
  );
}

function AttendingState({ reference, attendance }: { reference: string | null; attendance: { status: string; checkin_at: string | null; checkout_at: string | null } | null }) {
  return (
    <div className="text-center py-10">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
        <span className="text-2xl">✅</span>
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">Đã điểm danh vào</h3>
      <p className="text-gray-600 mb-6">Bạn đang trong trạng thái đã điểm danh vào. Mã tham chiếu: <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{reference}</span></p>
      {attendance?.checkin_at && (
        <div className="text-sm text-gray-500 mb-6">Đã điểm danh vào lúc {new Date(attendance.checkin_at).toLocaleString("vi-VN")}</div>
      )}
      <button
        onClick={() => {}}
        className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none"
        disabled
      >
        Điểm danh ra (mở vào giờ điểm danh ra)
      </button>
    </div>
  );
}

function PhotoCapture({ onPhoto, onPreview, onSubmit }: { onPhoto: (f: File | null) => void; onPreview: (u: string | null) => void; onSubmit: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  return (
    <div>
      <h3 className="text-base font-bold text-gray-900 mb-4">Ảnh minh chứng</h3>
      <p className="text-sm text-gray-600 mb-4">Chụp ảnh hoặc tải lên hình ảnh làm minh chứng điểm danh ra.</p>
      <div className="flex flex-col gap-3">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setFile(f);
            onPhoto(f);
            const url = URL.createObjectURL(f);
            setPreview(url);
            onPreview(url);
          }}
          className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
        />
        {preview && (
          <div className="relative">
            <img src={preview} alt="Xem trước" className="w-48 h-48 rounded-lg border border-gray-200 object-cover" />
            <button
              onClick={() => { setFile(null); setPreview(null); onPhoto(null); onPreview(null); }}
              className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
              aria-label="Xóa"
            >
              <span className="text-xs">✕</span>
            </button>
          </div>
        )}
      </div>
      <div className="mt-6">
        <button
          disabled={!file || uploading}
          onClick={onSubmit}
          className={`w-full rounded-lg px-4 py-3 text-white font-semibold focus:outline-none transition ${!file ? "bg-gray-300 text-gray-400" : "bg-indigo-600 hover:bg-indigo-700"}`}
        >
          {uploading ? "Đang tải lên…" : "Xác nhận &amp; điểm danh ra"}
        </button>
      </div>
    </div>
  );
}

function CompleteState({ attendance, reference }: { attendance: { status: string; checkin_at: string | null; checkout_at: string | null } | null; reference: string | null }) {
  const duration = attendance?.checkin_at && attendance?.checkout_at
    ? Math.round((new Date(attendance.checkout_at).getTime() - new Date(attendance.checkin_at).getTime()) / 60000)
    : null;
  return (
    <div className="text-center py-10">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
        <span className="text-2xl">🎉</span>
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">Hoàn tất điểm danh</h3>
      <p className="text-gray-600 mb-4">Cảm ơn bạn. Lượt điểm danh vào và ra của bạn đã được ghi nhận.</p>
      <div className="text-sm text-gray-600 mb-6">
        <div>Mã tham chiếu: <span className="font-mono">{reference}</span></div>
        {duration !== null && <div>Thời lượng: {duration} phút</div>}
      </div>
    </div>
  );
}
