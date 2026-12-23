"use client";

import { use, useEffect, useRef, useState, type FormEvent } from "react";
import { EVENT_STATUS_LABELS, ATTENDANCE_STATUS_LABELS, labelOf } from "@/lib/labels";
import { haversineDistanceMeters } from "@/lib/gps";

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

type AttendanceInfo = {
  status: string;
  checkin_at: string | null;
  checkout_at: string | null;
  duration_seconds?: number | null;
};

type GeoFix = { lat: number; lon: number; acc: number; ts: number };

type LookupMatch = {
  reference: string;
  participantName: string;
  participantIdentifier: string | null;
  attendanceStatus: string;
  checkinAt: string | null;
  checkoutAt: string | null;
};

type Stage =
  | "info"
  | "checkin-gps"
  | "attending"
  | "checkout-lookup"
  | "checkout-photo"
  | "checkout-gps"
  | "complete";

const FLOW_STEPS: { key: Stage; label: string }[] = [
  { key: "info", label: "Thông tin" },
  { key: "checkin-gps", label: "GPS vào" },
  { key: "attending", label: "Tham dự" },
  { key: "checkout-lookup", label: "Tra cứu ra" },
  { key: "checkout-photo", label: "Ảnh minh chứng" },
  { key: "checkout-gps", label: "GPS ra" },
  { key: "complete", label: "Hoàn tất" },
];

function randomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function geoErrorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case 1:
      return "Bạn đã từ chối quyền truy cập vị trí. Vui lòng bật quyền vị trí trong trình duyệt và thử lại.";
    case 2:
      return "Không xác định được vị trí hiện tại. Hãy ra nơi thoáng hơn và thử lại.";
    case 3:
      return "Hết thời gian lấy vị trí GPS. Vui lòng thử lại.";
    default:
      return "Không thể lấy vị trí GPS.";
  }
}

function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", { hour12: false });
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${sec} giây`;
  return `${sec} giây`;
}

function extractErrorDetails(data: any): string[] {
  if (!data) return [];
  if (Array.isArray(data.details)) return data.details.map((x: unknown) => String(x));
  if (data.details && typeof data.details === "object") {
    const out: string[] = [];
    for (const [key, val] of Object.entries(data.details)) {
      if (Array.isArray(val)) {
        for (const msg of val) out.push(`${key}: ${String(msg)}`);
      } else if (val != null) {
        out.push(`${key}: ${String(val)}`);
      }
    }
    return out;
  }
  return [];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể đọc tệp ảnh. Vui lòng chọn ảnh JPG, PNG hoặc WEBP."));
    img.src = src;
  });
}

export default function EventPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);

  const [event, setEvent] = useState<EventConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [clientNowMs, setClientNowMs] = useState(() => Date.now());

  const [stage, setStage] = useState<Stage>("info");
  const [reference, setReference] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<AttendanceInfo | null>(null);

  // Participant info form
  const [form, setForm] = useState({
    name: "",
    phone: "",
    identifier: "",
    organization: "",
    category: "",
  });
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // GPS tracking
  const [geo, setGeo] = useState<GeoFix | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoAttempt, setGeoAttempt] = useState(0);

  // Checkout lookup
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [matches, setMatches] = useState<LookupMatch[] | null>(null);

  // Checkout evidence photo
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // API submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitDetails, setSubmitDetails] = useState<string[]>([]);
  const checkinIdemRef = useRef<string | null>(null);

  // Load event and restore an existing attendance reference for this tab
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/events/${encodeURIComponent(code)}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!cancelled) setError("Không tìm thấy sự kiện.");
          return;
        }
        if (!res.ok) throw new Error("Không thể tải sự kiện");
        const data = await res.json();
        if (!data.event) {
          if (!cancelled) setError("Không tìm thấy sự kiện.");
          return;
        }
        if (cancelled) return;
        setEvent(data.event);
        if (data.serverTime) {
          setServerOffsetMs(new Date(data.serverTime).getTime() - Date.now());
        }
        setClientNowMs(Date.now());

        let storedRef: string | null = null;
        try {
          storedRef = sessionStorage.getItem(`cap_attendance_ref_${code}`);
        } catch {
          storedRef = null;
        }
        if (storedRef) {
          try {
            const ar = await fetch(`/api/attendance/${encodeURIComponent(storedRef)}`, { cache: "no-store" });
            if (ar.ok) {
              const rec = (await ar.json()).record;
              if (cancelled) return;
              setReference(storedRef);
              setAttendance({
                status: rec.attendanceStatus,
                checkin_at: rec.checkinAt ?? null,
                checkout_at: rec.checkoutAt ?? null,
                duration_seconds: rec.attendanceDurationSeconds ?? null,
              });
              if (rec.attendanceStatus === "COMPLETED") setStage("complete");
              else if (rec.attendanceStatus === "CHECKED_IN") setStage("attending");
            } else {
              sessionStorage.removeItem(`cap_attendance_ref_${code}`);
            }
          } catch {
            /* ignore restore errors */
          }
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Lỗi không xác định");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  // Keep time-based gating fresh while the page stays open
  useEffect(() => {
    const id = setInterval(() => setClientNowMs(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  // When the checkout window is active and check-in is closed, go straight to lookup
  useEffect(() => {
    if (!event || loading || stage !== "info") return;
    if (event.status !== "OPEN") return;
    const now = clientNowMs + serverOffsetMs;
    const cs = new Date(event.checkinStartAt).getTime();
    const ce = new Date(event.checkinEndAt).getTime();
    const inCheckin = now >= cs && now <= ce;
    const cos = event.checkoutStartAt ? new Date(event.checkoutStartAt).getTime() : null;
    const coe = event.checkoutEndAt ? new Date(event.checkoutEndAt).getTime() : null;
    const inCheckout = cos != null && coe != null && now >= cos && now <= coe;
    if (!inCheckin && inCheckout) {
      setLookupQuery("");
      setLookupError(null);
      setMatches(null);
      setStage("checkout-lookup");
    }
  }, [event, loading, stage, clientNowMs, serverOffsetMs]);

  // Live precise GPS tracking while on check-in or checkout GPS steps
  useEffect(() => {
    if (stage !== "checkin-gps" && stage !== "checkout-gps") return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Thiết bị hoặc trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    setGeoError(null);
    let watchId: number | null = null;
    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setGeo({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            acc: pos.coords.accuracy ?? 0,
            ts: pos.timestamp || Date.now(),
          });
          setGeoError(null);
        },
        (err) => setGeoError(geoErrorMessage(err)),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 }
      );
    } catch {
      setGeoError("Không thể khởi động theo dõi GPS.");
    }
    return () => {
      if (watchId != null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [stage, geoAttempt]);

  // Revoke previous evidence preview URL
  useEffect(() => {
    return () => {
      if (evidencePreview) URL.revokeObjectURL(evidencePreview);
    };
  }, [evidencePreview]);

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
    return (
      <div className="min-h-screen bg-[#f3f4f6] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 max-w-md w-full text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto">
            <span className="text-2xl">⚠️</span>
          </div>
          <h1 className="text-lg font-bold text-gray-900">{error ?? "Không tìm thấy sự kiện."}</h1>
          <a
            href="/"
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2.5 text-white font-semibold hover:bg-indigo-700"
          >
            Quay lại trang chủ
          </a>
        </div>
      </div>
    );
  }

  const nowMs = clientNowMs + serverOffsetMs;
  const checkinStartMs = new Date(event.checkinStartAt).getTime();
  const checkinEndMs = new Date(event.checkinEndAt).getTime();
  const checkoutStartMs = event.checkoutStartAt ? new Date(event.checkoutStartAt).getTime() : null;
  const checkoutEndMs = event.checkoutEndAt ? new Date(event.checkoutEndAt).getTime() : null;
  const eventOpen = event.status === "OPEN";
  const inCheckin = eventOpen && nowMs >= checkinStartMs && nowMs <= checkinEndMs;
  const inCheckout =
    eventOpen &&
    checkoutStartMs != null &&
    checkoutEndMs != null &&
    nowMs >= checkoutStartMs &&
    nowMs <= checkoutEndMs;

  const geoDistance =
    geo && event.latitude != null && event.longitude != null
      ? haversineDistanceMeters(geo.lat, geo.lon, event.latitude, event.longitude)
      : null;
  const geofenceRequired =
    event.requireGeofence && event.latitude != null && event.longitude != null;
  const outsideGeofence =
    geofenceRequired && geoDistance != null && geoDistance > event.geofenceRadiusMeters;
  const accuracyTooLow = geo != null && geo.acc > event.gpsAccuracyThresholdMeters;
  const gpsReady =
    geo != null &&
    Number.isFinite(geo.lat) &&
    Number.isFinite(geo.lon) &&
    !outsideGeofence &&
    !accuracyTooLow;

  const stepIndex = FLOW_STEPS.findIndex((s) => s.key === stage);

  function retryGeo() {
    setGeo(null);
    setGeoError(null);
    setGeoAttempt((n) => n + 1);
  }

  function handleStartCheckin() {
    const name = form.name.trim();
    const phone = form.phone.trim();
    if (!name) {
      setFormError("Vui lòng nhập họ và tên.");
      return;
    }
    if (!phone) {
      setFormError("Vui lòng nhập số điện thoại.");
      return;
    }
    const missing = event!.custom_fields.find((f) => {
      if (!f.required) return false;
      const v = (customValues[f.id] ?? "").trim();
      if (f.fieldType === "checkbox") return v !== "true";
      return !v;
    });
    if (missing) {
      setFormError(`Vui lòng nhập "${missing.fieldName}".`);
      return;
    }
    if (!eventOpen) {
      setFormError("Sự kiện hiện không mở để điểm danh.");
      return;
    }
    if (!inCheckin) {
      setFormError("Hiện không nằm trong khung giờ điểm danh vào.");
      return;
    }
    setFormError(null);
    setSubmitError(null);
    setSubmitDetails([]);
    setGeo(null);
    setGeoError(null);
    setGeoAttempt((n) => n + 1);
    if (!checkinIdemRef.current) checkinIdemRef.current = randomUuid();
    setStage("checkin-gps");
  }

  async function handleSubmitCheckin() {
    if (!geo || !gpsReady || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitDetails([]);
    try {
      const customFields = Object.fromEntries(
        Object.entries(customValues).filter(([, v]) => v.trim() !== "")
      );
      const payload = {
        participant_name: form.name.trim(),
        participant_phone: form.phone.trim(),
        participant_identifier: form.identifier.trim() || undefined,
        participant_organization: form.organization.trim() || undefined,
        participant_category: form.category.trim() || undefined,
        latitude: geo.lat,
        longitude: geo.lon,
        accuracy: Math.max(geo.acc || 0, 0.1),
        gps_timestamp: new Date(geo.ts + serverOffsetMs).toISOString(),
        idempotency_key: checkinIdemRef.current ?? randomUuid(),
        custom_fields: Object.keys(customFields).length ? customFields : undefined,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
      };
      const res = await fetch(`/api/events/${encodeURIComponent(code)}/check-in`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(typeof data.error === "string" ? data.error : "Điểm danh vào thất bại");
        setSubmitDetails(extractErrorDetails(data));
        return;
      }
      const ref: string | undefined = data.attendance_reference;
      if (!ref) {
        setSubmitError("Máy chủ không trả về mã tham chiếu điểm danh.");
        return;
      }
      setReference(ref);
      setAttendance({
        status: data.attendance_status ?? "CHECKED_IN",
        checkin_at: data.checkin_at ?? new Date().toISOString(),
        checkout_at: null,
      });
      try {
        sessionStorage.setItem(`cap_attendance_ref_${code}`, ref);
      } catch {
        /* ignore storage errors */
      }
      checkinIdemRef.current = null;
      setSubmitError(null);
      setSubmitDetails([]);
      setStage("attending");
    } catch {
      setSubmitError("Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (!q || lookupLoading) return;
    setLookupLoading(true);
    setLookupError(null);
    setMatches(null);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(code)}/check-out/lookup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookupError(typeof data.error === "string" ? data.error : "Không thể tra cứu điểm danh.");
        return;
      }
      const list: LookupMatch[] = Array.isArray(data.matches) ? data.matches : [];
      setMatches(list);
      if (list.length === 0) {
        setLookupError(
          "Không tìm thấy bản ghi điểm danh vào cho thông tin này. Bạn có thể chưa điểm danh vào sự kiện."
        );
      }
    } catch {
      setLookupError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLookupLoading(false);
    }
  }

  function selectCheckedInMatch(match: LookupMatch) {
    setReference(match.reference);
    setAttendance({
      status: match.attendanceStatus,
      checkin_at: match.checkinAt,
      checkout_at: match.checkoutAt,
    });
    try {
      sessionStorage.setItem(`cap_attendance_ref_${code}`, match.reference);
    } catch {
      /* ignore storage errors */
    }
    setLookupError(null);
    setSubmitError(null);
    setSubmitDetails([]);
    setEvidenceFile(null);
    setEvidencePreview(null);
    setEvidenceError(null);
    setGeo(null);
    setGeoError(null);
    if (event!.requireCheckoutEvidence === "NONE") {
      setGeoAttempt((n) => n + 1);
      setStage("checkout-gps");
    } else {
      setStage("checkout-photo");
    }
  }

  function showCompletedMatch(match: LookupMatch) {
    setReference(match.reference);
    let duration: number | null = null;
    if (match.checkinAt && match.checkoutAt) {
      duration = Math.max(
        0,
        Math.floor((new Date(match.checkoutAt).getTime() - new Date(match.checkinAt).getTime()) / 1000)
      );
    }
    setAttendance({
      status: match.attendanceStatus,
      checkin_at: match.checkinAt,
      checkout_at: match.checkoutAt,
      duration_seconds: duration,
    });
    setStage("complete");
  }

  async function handleEvidenceFile(file: File | null | undefined) {
    if (!file) return;
    setEvidenceError(null);
    setProcessingPhoto(true);
    let sourceUrl: string | null = null;
    try {
      if (!file.type.startsWith("image/")) {
        throw new Error("Vui lòng chọn tệp ảnh.");
      }
      sourceUrl = URL.createObjectURL(file);
      const img = await loadImage(sourceUrl);
      const maxDim = 1440;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Không thể xử lý ảnh trên thiết bị này.");
      ctx.drawImage(img, 0, 0, w, h);

      // Burn a timestamp + event/participant watermark into the photo
      const stampDate = new Date(Date.now() + serverOffsetMs);
      const stampTimezone = event!.timezone || "Asia/Ho_Chi_Minh";
      const stampText = stampDate.toLocaleString("vi-VN", { hour12: false, timeZone: stampTimezone });
      const line1 = `THỜI GIAN: ${stampText}`;
      const line2 = [event!.title, reference, form.name.trim()].filter(Boolean).join(" • ");
      const pad = Math.max(12, Math.round(w * 0.02));
      const font1 = Math.max(16, Math.round(w * 0.028));
      const font2 = Math.max(12, Math.round(w * 0.02));
      const boxH = pad * 2 + font1 + font2 + 10;
      ctx.fillStyle = "rgba(17, 24, 39, 0.72)";
      ctx.fillRect(0, h - boxH, w, boxH);
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "top";
      ctx.font = `700 ${font1}px sans-serif`;
      ctx.fillText(line1, pad, h - boxH + pad, w - pad * 2);
      ctx.font = `500 ${font2}px sans-serif`;
      ctx.fillText(line2, pad, h - boxH + pad + font1 + 6, w - pad * 2);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Không thể tạo ảnh minh chứng.");
      const safeRef = (reference ?? "attendance").replace(/[^A-Za-z0-9_-]/g, "");
      const outFile = new File([blob], `checkout-${safeRef}-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      setEvidenceFile(outFile);
      setEvidencePreview(URL.createObjectURL(outFile));
    } catch (err) {
      setEvidenceError(err instanceof Error ? err.message : "Không thể xử lý ảnh đã chọn.");
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      setProcessingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  }

  function handleContinueFromPhoto() {
    if (event!.requireCheckoutEvidence === "MANDATORY" && !evidenceFile) {
      setEvidenceError("Vui lòng chụp hoặc tải lên ảnh minh chứng điểm danh ra.");
      return;
    }
    setEvidenceError(null);
    setSubmitError(null);
    setSubmitDetails([]);
    setGeo(null);
    setGeoError(null);
    setGeoAttempt((n) => n + 1);
    setStage("checkout-gps");
  }

  async function handleSubmitCheckout() {
    if (!reference || !geo || !gpsReady || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitDetails([]);
    try {
      const fd = new FormData();
      fd.append("attendance_reference", reference);
      fd.append("latitude", String(geo.lat));
      fd.append("longitude", String(geo.lon));
      fd.append("accuracy", String(Math.max(geo.acc || 0, 0.1)));
      fd.append("gps_timestamp", new Date(geo.ts + serverOffsetMs).toISOString());
      fd.append("user_agent", typeof navigator !== "undefined" ? navigator.userAgent : "");
      if (evidenceFile) fd.append("evidence", evidenceFile, evidenceFile.name);

      const res = await fetch(`/api/events/${encodeURIComponent(code)}/check-out`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(typeof data.error === "string" ? data.error : "Điểm danh ra thất bại");
        setSubmitDetails(extractErrorDetails(data));
        return;
      }
      setAttendance((prev) => ({
        status: data.attendance_status ?? "COMPLETED",
        checkin_at: prev?.checkin_at ?? attendance?.checkin_at ?? null,
        checkout_at: data.checkout_at ?? new Date().toISOString(),
        duration_seconds: data.attendance_duration_seconds ?? null,
      }));
      setSubmitError(null);
      setSubmitDetails([]);
      setStage("complete");
    } catch {
      setSubmitError("Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent";
  const labelClass = "block text-sm font-medium text-gray-900 mb-1";

  return (
    <div className="min-h-screen bg-[#f3f4f6]">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <a href="/" className="text-indigo-600 hover:text-indigo-800 text-sm">
            &larr; Quay lại danh sách sự kiện
          </a>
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
            <div>
              <span className="font-medium text-gray-900">Địa điểm</span>
              <br />
              {event.venueName ?? "—"}
            </div>
            <div>
              <span className="font-medium text-gray-900">Điểm danh vào</span>
              <br />
              {fmtDateTime(event.checkinStartAt)} – {fmtDateTime(event.checkinEndAt)}
            </div>
            {event.checkoutStartAt && event.checkoutEndAt && (
              <div>
                <span className="font-medium text-gray-900">Điểm danh ra</span>
                <br />
                {fmtDateTime(event.checkoutStartAt)} – {fmtDateTime(event.checkoutEndAt)}
              </div>
            )}
            <div>
              <span className="font-medium text-gray-900">Bán kính cho phép (grace)</span>
              <br />
              {event.geofenceRadiusMeters} m
            </div>
            <div>
              <span className="font-medium text-gray-900">Trạng thái</span>
              <br />
              <span
                className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                  event.status === "OPEN"
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {labelOf(EVENT_STATUS_LABELS, event.status)}
              </span>
            </div>
          </div>
        </div>

        {/* Attendance flow */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6">
            {FLOW_STEPS.map((s, idx) => {
              const active = stage === s.key;
              const done = stepIndex >= 0 && idx < stepIndex;
              return (
                <div key={s.key} className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      active ? "bg-indigo-600" : done ? "bg-green-500" : "bg-gray-300"
                    }`}
                  />
                  <span
                    className={`text-xs font-medium ${
                      active ? "text-indigo-700" : done ? "text-green-600" : "text-gray-400"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Step 1: participant info + check-in start */}
          {stage === "info" && (
            <div className="space-y-5">
              {inCheckin ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleStartCheckin();
                  }}
                  className="space-y-4"
                >
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Thông tin người tham gia</h3>
                    <p className="text-sm text-gray-600">
                      Nhập thông tin để bắt đầu quy trình điểm danh vào bằng GPS.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Họ và tên *</label>
                      <input
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Số điện thoại *</label>
                      <input
                        required
                        inputMode="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Mã định danh / CCCD / Mã đoàn viên</label>
                      <input
                        value={form.identifier}
                        onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Đơn vị / Tổ chức</label>
                      <input
                        value={form.organization}
                        onChange={(e) => setForm({ ...form, organization: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Phân loại</label>
                      <input
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {event.custom_fields.length > 0 && (
                    <div className="space-y-3 pt-3 border-t border-gray-100">
                      <p className="text-sm font-semibold text-gray-800">Thông tin bổ sung</p>
                      {event.custom_fields.map((f) => {
                        const value = customValues[f.id] ?? "";
                        const setVal = (v: string) =>
                          setCustomValues((prev) => ({ ...prev, [f.id]: v }));
                        const options = (f.options ?? "")
                          .split(/\r?\n|,/)
                          .map((o) => o.trim())
                          .filter(Boolean);
                        const fieldLabel = `${f.fieldName}${f.required ? " *" : ""}`;
                        if (f.fieldType === "dropdown") {
                          return (
                            <div key={f.id}>
                              <label className={labelClass}>{fieldLabel}</label>
                              <select
                                value={value}
                                onChange={(e) => setVal(e.target.value)}
                                className={inputClass}
                              >
                                <option value="">-- Chọn --</option>
                                {options.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        }
                        if (f.fieldType === "radio") {
                          return (
                            <div key={f.id}>
                              <p className={labelClass}>{fieldLabel}</p>
                              <div className="space-y-1">
                                {options.map((o) => (
                                  <label key={o} className="flex items-center gap-2 text-sm text-gray-700">
                                    <input
                                      type="radio"
                                      name={`cf_${f.id}`}
                                      checked={value === o}
                                      onChange={() => setVal(o)}
                                    />
                                    {o}
                                  </label>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        if (f.fieldType === "checkbox") {
                          return (
                            <label key={f.id} className="flex items-center gap-2 text-sm text-gray-700">
                              <input
                                type="checkbox"
                                checked={value === "true"}
                                onChange={(e) => setVal(e.target.checked ? "true" : "")}
                              />
                              {fieldLabel}
                            </label>
                          );
                        }
                        return (
                          <div key={f.id}>
                            <label className={labelClass}>{fieldLabel}</label>
                            <input
                              type={
                                f.fieldType === "number"
                                  ? "number"
                                  : f.fieldType === "date"
                                    ? "date"
                                    : "text"
                              }
                              value={value}
                              onChange={(e) => setVal(e.target.value)}
                              className={inputClass}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <ErrorBox message={formError} />

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none"
                  >
                    Tiếp tục — Xác thực GPS điểm danh vào
                  </button>

                  {inCheckout && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupQuery("");
                        setMatches(null);
                        setLookupError(null);
                        setStage("checkout-lookup");
                      }}
                      className="w-full text-sm text-indigo-600 hover:underline"
                    >
                      Đã điểm danh vào? Tra cứu điểm danh ra tại đây
                    </button>
                  )}
                </form>
              ) : (
                <div className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto">
                    <span className="text-2xl">🕒</span>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">
                    {eventOpen ? "Ngoài khung giờ điểm danh vào" : "Sự kiện chưa mở"}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {!eventOpen
                      ? `Sự kiện hiện ở trạng thái "${labelOf(EVENT_STATUS_LABELS, event.status)}".`
                      : nowMs < checkinStartMs
                        ? `Chưa đến giờ điểm danh vào. Bắt đầu lúc ${fmtDateTime(event.checkinStartAt)}.`
                        : nowMs > checkinEndMs
                          ? `Đã hết giờ điểm danh vào lúc ${fmtDateTime(event.checkinEndAt)}.`
                          : "Hiện không nằm trong khung giờ điểm danh vào."}
                  </p>
                  {inCheckout && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupQuery("");
                        setMatches(null);
                        setLookupError(null);
                        setStage("checkout-lookup");
                      }}
                      className="w-full rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700 focus:outline-none"
                    >
                      Điểm danh ra — Tra cứu thông tin
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 2: check-in GPS */}
          {stage === "checkin-gps" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Xác thực vị trí GPS — Điểm danh vào</h3>
                <p className="text-sm text-gray-600">
                  Hệ thống theo dõi vị trí chính xác của bạn so với địa điểm sự kiện. Bạn chỉ có thể
                  điểm danh vào khi nằm trong bán kính cho phép.
                </p>
              </div>
              <GpsInfoCard
                event={event}
                geo={geo}
                geoError={geoError}
                distance={geoDistance}
                outside={outsideGeofence}
                accuracyTooLow={accuracyTooLow}
                onRetry={retryGeo}
              />
              <ErrorBox message={submitError} details={submitDetails} />
              <button
                type="button"
                onClick={handleSubmitCheckin}
                disabled={!gpsReady || submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none disabled:opacity-50"
              >
                {submitting ? "Đang điểm danh vào…" : "Xác nhận điểm danh vào"}
              </button>
              <button
                type="button"
                onClick={() => setStage("info")}
                disabled={submitting}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none disabled:opacity-50"
              >
                Quay lại nhập thông tin
              </button>
            </div>
          )}

          {/* Step 3: checked-in / attending */}
          {stage === "attending" && (
            <div className="space-y-5">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">✅</span>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Đã điểm danh vào</h3>
                <p className="text-gray-600">
                  Mã tham chiếu:{" "}
                  <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{reference}</span>
                </p>
                {attendance?.checkin_at && (
                  <p className="text-sm text-gray-500 mt-1">
                    Đã điểm danh vào lúc {fmtDateTime(attendance.checkin_at)}
                  </p>
                )}
              </div>

              {checkoutStartMs != null && checkoutEndMs != null ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                  <p className="text-sm text-gray-600 text-center">
                    Thời gian điểm danh ra: {fmtDateTime(event.checkoutStartAt)} –{" "}
                    {fmtDateTime(event.checkoutEndAt)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLookupQuery(reference ?? form.name.trim() ?? "");
                      setMatches(null);
                      setLookupError(null);
                      setStage("checkout-lookup");
                    }}
                    disabled={!inCheckout}
                    className="w-full rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700 focus:outline-none disabled:opacity-50"
                  >
                    {!eventOpen
                      ? "Sự kiện chưa mở"
                      : nowMs < checkoutStartMs
                        ? "Chưa đến giờ điểm danh ra"
                        : nowMs > checkoutEndMs
                          ? "Đã hết giờ điểm danh ra"
                          : "Điểm danh ra"}
                  </button>
                  {inCheckout && (
                    <p className="text-xs text-gray-500 text-center">
                      Ở bước tiếp theo, nhập họ tên hoặc mã tham chiếu để xác nhận bạn đã điểm danh
                      vào, sau đó chụp ảnh có dấu thời gian và xác thực GPS.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-center text-sm text-gray-500">
                  Sự kiện này không yêu cầu điểm danh ra.
                </p>
              )}
            </div>
          )}

          {/* Step 4: checkout lookup by name/ID */}
          {stage === "checkout-lookup" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Tra cứu điểm danh ra</h3>
                <p className="text-sm text-gray-600">
                  Nhập họ tên, mã tham chiếu, số điện thoại hoặc mã định danh bạn đã dùng khi điểm
                  danh vào để kiểm tra trạng thái.
                </p>
              </div>

              <form onSubmit={handleLookup} className="space-y-3">
                <div>
                  <label className={labelClass}>Họ tên / Mã tham chiếu / Số điện thoại</label>
                  <input
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A hoặc ATT-..."
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading || !lookupQuery.trim()}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none disabled:opacity-50"
                >
                  {lookupLoading ? "Đang tra cứu…" : "Kiểm tra điểm danh vào"}
                </button>
              </form>

              <ErrorBox message={lookupError} />

              {matches && matches.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-gray-800">Kết quả tra cứu:</p>
                  {matches.map((m) => (
                    <div
                      key={m.reference}
                      className="rounded-xl border border-gray-200 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{m.participantName}</p>
                          <p className="text-xs font-mono text-gray-500">{m.reference}</p>
                          {m.participantIdentifier && (
                            <p className="text-xs text-gray-500">
                              Mã định danh: {m.participantIdentifier}
                            </p>
                          )}
                          {m.checkinAt && (
                            <p className="text-xs text-gray-500">
                              Điểm danh vào lúc {fmtDateTime(m.checkinAt)}
                            </p>
                          )}
                        </div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                            m.attendanceStatus === "CHECKED_IN"
                              ? "bg-blue-100 text-blue-700"
                              : m.attendanceStatus === "COMPLETED"
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {labelOf(ATTENDANCE_STATUS_LABELS, m.attendanceStatus)}
                        </span>
                      </div>
                      {m.attendanceStatus === "CHECKED_IN" ? (
                        <button
                          type="button"
                          onClick={() => selectCheckedInMatch(m)}
                          className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-white font-semibold hover:bg-green-700 focus:outline-none"
                        >
                          Tiếp tục điểm danh ra
                        </button>
                      ) : m.attendanceStatus === "COMPLETED" ? (
                        <div className="space-y-2">
                          <p className="text-sm text-green-700">
                            Bạn đã điểm danh ra lúc {fmtDateTime(m.checkoutAt)}.
                          </p>
                          <button
                            type="button"
                            onClick={() => showCompletedMatch(m)}
                            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none"
                          >
                            Xem thông tin hoàn tất
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm text-red-600">
                          Bản ghi này không ở trạng thái có thể điểm danh ra.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {reference && attendance?.checkin_at && attendance.status === "CHECKED_IN" && (
                <button
                  type="button"
                  onClick={() => setStage("attending")}
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none"
                >
                  Quay lại trạng thái tham dự
                </button>
              )}
            </div>
          )}

          {/* Step 5: time-marked evidence photo */}
          {stage === "checkout-photo" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Ảnh minh chứng điểm danh ra</h3>
                <p className="text-sm text-gray-600">
                  Chụp hoặc tải lên ảnh minh chứng. Hệ thống sẽ đóng dấu thời gian, tên sự kiện và
                  mã tham chiếu lên ảnh trước khi gửi đi.
                </p>
                {reference && (
                  <p className="text-xs text-gray-500 mt-1">
                    Mã tham chiếu: <span className="font-mono">{reference}</span>
                  </p>
                )}
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleEvidenceFile(file);
                }}
              />

              {evidencePreview ? (
                <div className="space-y-3">
                  <img
                    src={evidencePreview}
                    alt="Ảnh minh chứng có dấu thời gian"
                    className="w-full rounded-lg border border-gray-200"
                  />
                  <p className="text-xs text-gray-500">
                    Ảnh đã được đóng dấu thời gian. Chụp lại nếu ảnh không rõ hoặc sai thời điểm.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={processingPhoto}
                      className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none disabled:opacity-50"
                    >
                      Chụp / chọn ảnh khác
                    </button>
                    <button
                      type="button"
                      onClick={handleContinueFromPhoto}
                      disabled={processingPhoto}
                      className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none disabled:opacity-50"
                    >
                      Tiếp tục — Xác thực GPS điểm danh ra
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={processingPhoto}
                  className="w-full rounded-xl border-2 border-dashed border-gray-300 px-4 py-10 text-center hover:border-indigo-400 focus:outline-none disabled:opacity-50"
                >
                  <span className="block text-3xl mb-2">📷</span>
                  <span className="block text-sm font-semibold text-gray-800">
                    {processingPhoto ? "Đang xử lý ảnh…" : "Chụp / tải ảnh minh chứng"}
                  </span>
                  <span className="block text-xs text-gray-500 mt-1">
                    Ảnh JPG, PNG hoặc WEBP. Ảnh sẽ được đóng dấu thời gian tự động.
                  </span>
                </button>
              )}

              <ErrorBox message={evidenceError} />

              {event.requireCheckoutEvidence === "OPTIONAL" && !evidenceFile && (
                <button
                  type="button"
                  onClick={handleContinueFromPhoto}
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none"
                >
                  Bỏ qua ảnh và tiếp tục
                </button>
              )}
            </div>
          )}

          {/* Step 6: checkout GPS + submit */}
          {stage === "checkout-gps" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Xác thực vị trí GPS — Điểm danh ra
                </h3>
                <p className="text-sm text-gray-600">
                  Hệ thống theo dõi vị trí chính xác của bạn so với địa điểm sự kiện trước khi hoàn
                  tất điểm danh ra.
                </p>
                {reference && (
                  <p className="text-xs text-gray-500 mt-1">
                    Mã tham chiếu: <span className="font-mono">{reference}</span>
                  </p>
                )}
              </div>
              <GpsInfoCard
                event={event}
                geo={geo}
                geoError={geoError}
                distance={geoDistance}
                outside={outsideGeofence}
                accuracyTooLow={accuracyTooLow}
                onRetry={retryGeo}
              />
              <ErrorBox message={submitError} details={submitDetails} />
              <button
                type="button"
                onClick={handleSubmitCheckout}
                disabled={!gpsReady || submitting}
                className="w-full rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700 focus:outline-none disabled:opacity-50"
              >
                {submitting ? "Đang điểm danh ra…" : "Xác nhận điểm danh ra"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (event.requireCheckoutEvidence === "NONE") {
                    setStage("checkout-lookup");
                  } else {
                    setStage("checkout-photo");
                  }
                }}
                disabled={submitting}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-700 font-semibold hover:bg-gray-50 focus:outline-none disabled:opacity-50"
              >
                Quay lại
              </button>
            </div>
          )}

          {/* Step 7: complete */}
          {stage === "complete" && (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                <span className="text-2xl">✅</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900">Hoàn tất điểm danh</h3>
              {reference && (
                <p className="text-gray-600">
                  Mã tham chiếu:{" "}
                  <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">
                    {reference}
                  </span>
                </p>
              )}
              <div className="text-sm text-gray-600 space-y-1">
                {attendance?.checkin_at && (
                  <p>Điểm danh vào: {fmtDateTime(attendance.checkin_at)}</p>
                )}
                {attendance?.checkout_at && (
                  <p>Điểm danh ra: {fmtDateTime(attendance.checkout_at)}</p>
                )}
                {attendance?.duration_seconds != null && (
                  <p>Thời lượng tham dự: {formatDuration(attendance.duration_seconds)}</p>
                )}
              </div>
              {attendance?.status && (
                <p className="text-xs text-green-700">
                  Trạng thái: {labelOf(ATTENDANCE_STATUS_LABELS, attendance.status)}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ message, details }: { message: string | null; details?: string[] }) {
  if (!message) return null;
  return (
    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm space-y-1">
      <p className="font-medium">{message}</p>
      {details && details.length > 0 && (
        <ul className="list-disc list-inside text-xs space-y-0.5">
          {details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GpsInfoCard({
  event,
  geo,
  geoError,
  distance,
  outside,
  accuracyTooLow,
  onRetry,
}: {
  event: EventConfig;
  geo: GeoFix | null;
  geoError: string | null;
  distance: number | null;
  outside: boolean;
  accuracyTooLow: boolean;
  onRetry: () => void;
}) {
  const hasTarget = event.latitude != null && event.longitude != null;
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-gray-900">Vị trí GPS</span>
        <span
          className={`text-xs font-medium ${geo ? "text-green-600" : "text-amber-600"}`}
        >
          {geo ? "● Đang theo dõi" : "Đang lấy vị trí…"}
        </span>
      </div>
      {geoError && <p className="text-red-600">{geoError}</p>}
      {geo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-gray-700">
          <div>
            Tọa độ:{" "}
            <span className="font-mono">
              {geo.lat.toFixed(6)}, {geo.lon.toFixed(6)}
            </span>
          </div>
          <div>
            Sai số: <span className="font-mono">{geo.acc.toFixed(1)} m</span>
          </div>
          {hasTarget && distance != null && (
            <div>
              Cách sự kiện:{" "}
              <span
                className={`font-mono font-semibold ${
                  outside ? "text-red-600" : "text-green-600"
                }`}
              >
                {distance.toFixed(1)} m
              </span>
            </div>
          )}
          {hasTarget && (
            <div>
              Bán kính cho phép (grace):{" "}
              <span className="font-mono">{event.geofenceRadiusMeters} m</span>
            </div>
          )}
        </div>
      )}
      {geo && accuracyTooLow && (
        <p className="text-red-600">
          Sai số GPS ({geo.acc.toFixed(1)} m) vượt ngưỡng cho phép (
          {event.gpsAccuracyThresholdMeters} m). Hãy đợi tín hiệu GPS chính xác hơn.
        </p>
      )}
      {geo && outside && (
        <p className="text-red-600">
          Bạn đang ở ngoài bán kính cho phép của sự kiện. Vui lòng di chuyển lại gần địa điểm để
          tiếp tục.
        </p>
      )}
      <button
        type="button"
        onClick={onRetry}
        className="text-xs text-indigo-600 hover:underline"
      >
        Làm mới vị trí
      </button>
    </div>
  );
}
