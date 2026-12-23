import { z } from "zod";

export const eventCodeSchema = z.object({
  code: z.string().min(1, "Thiếu mã sự kiện"),
});

// `searchParams.get(...)` returns `null` when a param is absent. `z.coerce.number()`
// turns `null` into 0 (failing `.positive()`), and `.default()` only applies to
// `undefined`, so normalize null/empty strings to undefined first.
const queryInt = (defaultValue: number, max?: number) =>
  z.preprocess(
    (v) => (v === null || v === "" || v === undefined ? undefined : v),
    max !== undefined
      ? z.coerce.number().int().positive().max(max).default(defaultValue)
      : z.coerce.number().int().positive().default(defaultValue)
  );

export const paginationSchema = z.object({
  page: queryInt(1),
  pageSize: queryInt(20, 100),
  search: z.string().optional(),
  status: z.string().optional(),
});

const customFieldInputSchema = z.object({
  field_name: z.string().min(1),
  field_type: z.enum(["text", "number", "dropdown", "radio", "checkbox", "date"]),
  required: z.boolean().default(false),
  options: z.string().optional(),
  sort_order: z.coerce.number().int().default(0),
});

// Base shape without defaults so that partial updates do not overwrite
// existing fields with defaults for keys the client did not send.
const eventBaseShape = {
  title: z.string().min(1, "Vui lòng nhập tên sự kiện"),
  description: z.string().optional(),
  venue_name: z.string().optional(),
  venue_address: z.string().optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  geofence_radius_meters: z.coerce.number().int().positive().max(50000),
  checkin_start_at: z.string().datetime({ offset: true }),
  checkin_end_at: z.string().datetime({ offset: true }),
  checkout_start_at: z.string().datetime({ offset: true }).optional(),
  checkout_end_at: z.string().datetime({ offset: true }).optional(),
  timezone: z.string(),
  access_type: z.enum(["PUBLIC", "ACCESS_CODE", "INVITATION_ONLY", "LOGIN_REQUIRED"]),
  access_code: z.string().optional(),
  require_login: z.boolean(),
  require_gps_checkin: z.boolean(),
  require_gps_checkout: z.boolean(),
  gps_accuracy_threshold_meters: z.coerce.number().int().positive().max(1000),
  require_geofence: z.boolean(),
  require_checkout_evidence: z.enum(["NONE", "OPTIONAL", "MANDATORY"]),
  allow_multiple_attendance: z.boolean(),
  max_attendance: z.coerce.number().int().positive().optional(),
  bannerImage: z.string().url("Vui lòng nhập URL ảnh banner").optional(),
  custom_fields: z.array(customFieldInputSchema),
};

export const createEventSchema = z.object({
  ...eventBaseShape,
  geofence_radius_meters: eventBaseShape.geofence_radius_meters.default(100),
  timezone: eventBaseShape.timezone.default("Asia/Ho_Chi_Minh"),
  access_type: eventBaseShape.access_type.default("PUBLIC"),
  require_login: eventBaseShape.require_login.default(false),
  require_gps_checkin: eventBaseShape.require_gps_checkin.default(true),
  require_gps_checkout: eventBaseShape.require_gps_checkout.default(true),
  gps_accuracy_threshold_meters: eventBaseShape.gps_accuracy_threshold_meters.default(20),
  require_geofence: eventBaseShape.require_geofence.default(true),
  require_checkout_evidence: eventBaseShape.require_checkout_evidence.default("MANDATORY"),
  allow_multiple_attendance: eventBaseShape.allow_multiple_attendance.default(false),
  custom_fields: eventBaseShape.custom_fields.default([]),
});

export const updateEventSchema = z.object(eventBaseShape).partial();

export const checkInSchema = z.object({
  participant_name: z.string().min(1, "Vui lòng nhập họ và tên"),
  participant_phone: z.string().min(1, "Vui lòng nhập số điện thoại"),
  participant_identifier: z.string().optional(),
  participant_organization: z.string().optional(),
  participant_category: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number().positive(),
  gps_timestamp: z.string().datetime(),
  idempotency_key: z.string().uuid().optional(),
  custom_fields: z.record(z.string(), z.string()).optional(),
  user_agent: z.string().optional(),
});

export const checkOutSchema = z.object({
  attendance_reference: z.string().min(1, "Thiếu mã tham chiếu điểm danh"),
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number().positive(),
  gps_timestamp: z.string().datetime(),
  idempotency_key: z.string().uuid().optional(),
  user_agent: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export const attendanceStatusUpdateSchema = z.object({
  attendance_status: z.enum([
    "NOT_CHECKED_IN",
    "CHECKED_IN",
    "COMPLETED",
    "MISSING_CHECKOUT",
    "FLAGGED",
    "REJECTED",
    "ADMIN_REVIEWED",
  ]),
  admin_notes: z.string().optional(),
});

export const exportReportSchema = z.object({
  event_id: z.string().uuid().optional(),
  format: z.enum(["csv", "xlsx", "pdf"]).default("csv"),
  status: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  participant: z.string().optional(),
  organization: z.string().optional(),
});
