import { NextRequest } from "next/server";
import { withHandler, json, validateBody, checkIdempotency, logAudit } from "@/app/api/_lib/route-helper";
import { checkInSchema, eventCodeSchema } from "@/app/api/_lib/schemas";
import {
  getEventByCode,
  countAttendanceByEvent,
  countAttendanceByEventPhone,
  getAttendanceByIdempotencyKey,
  createAttendanceRecord,
  createAccessLog,
  createAuditLog,
} from "@/db/repository";
import { withTx } from "@/db/index";
import * as schema from "@/db/schema";
import { isValidCoordinate, isWithinGeofence, isGpsFresh } from "@/lib/gps";

const { attendanceRecords: schemaAttendances, attendanceVerificationLogs: schemaVerificationLogs, attendanceCustomFieldValues: schemaCFV } = schema;

const MAX_GPS_AGE_MS = 5 * 60 * 1000;

const handler = withHandler(
  async (req: NextRequest, { params }: any) => {
    const { code } = await params;
    eventCodeSchema.parse({ code });

    const body = await validateBody(req, checkInSchema);
    const {
      participant_name,
      participant_phone,
      participant_identifier,
      participant_organization,
      participant_category,
      latitude,
      longitude,
      accuracy,
      gps_timestamp,
      idempotency_key,
      custom_fields,
      user_agent,
    } = body;

    const event = await getEventByCode(code);
    if (!event) return json({ error: "Không tìm thấy sự kiện" }, 404);

    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    await createAccessLog({ eventId: event.id, accessAttemptType: "CHECK_IN", result: "FAILURE", ipAddress: ip, userAgent: user_agent });

    const now = new Date();
    if (event.status !== "OPEN") {
      return json({ error: "Sự kiện chưa mở để điểm danh vào", status: event.status }, 409);
    }
    const checkinStart = new Date(event.checkinStartAt);
    const checkinEnd = new Date(event.checkinEndAt);
    if (now < checkinStart || now > checkinEnd) {
      return json({ error: "Chưa đến hoặc đã hết khung giờ điểm danh vào", stage: "checkin" }, 409);
    }

    if (idempotency_key) {
      const existing = await checkIdempotency(idempotency_key);
      if (existing) {
        await logAudit({ actorUserId: undefined, action: "ATTENDANCE_CHECK_IN_IDEMPOTENT_REPLAY", entityType: "AttendanceRecord", entityId: existing.id, newValues: { reference: existing.attendanceReference } });
        return json({ status: "replayed", attendance_reference: existing.attendanceReference, attendance_status: existing.attendanceStatus, checkin_at: existing.checkinAt });
      }
    }

    if (event.maxAttendance) {
      const count = await countAttendanceByEvent(event.id);
      if (count >= event.maxAttendance) {
        return json({ error: "Sự kiện đã đạt số lượt điểm danh tối đa" }, 409);
      }
    }

    if (!event.allowMultipleAttendance) {
      const existingCount = await countAttendanceByEventPhone(event.id, participant_phone);
      if (existingCount > 0) {
        return json({ error: "Số điện thoại này đã có bản ghi điểm danh vào", reference: null }, 409);
      }
    }

    // GPS validation
    const gpsErrors: string[] = [];
    if (!isValidCoordinate(latitude, longitude)) gpsErrors.push("Tọa độ GPS không hợp lệ");
    if (!isGpsFresh(gps_timestamp, MAX_GPS_AGE_MS)) gpsErrors.push("Dữ liệu GPS đã cũ. Vui lòng lấy lại vị trí mới.");
    if (accuracy > event.gpsAccuracyThresholdMeters) {
      gpsErrors.push(`Độ chính xác GPS (${accuracy.toFixed(1)} m) vượt ngưỡng cho phép (${event.gpsAccuracyThresholdMeters} m).`);
    }

    let geofenceWithin = false;
    let distanceMeters: number | null = null;
    let geofenceResult: "PASSED" | "FAILED" | "SKIPPED" = "SKIPPED";

    if (event.latitude != null && event.longitude != null) {
      if (isValidCoordinate(latitude, longitude)) {
        const { within, distanceMeters: d } = isWithinGeofence(latitude, longitude, event.latitude, event.longitude, event.geofenceRadiusMeters);
        geofenceWithin = within;
        distanceMeters = d;
        geofenceResult = event.requireGeofence ? (within ? "PASSED" : "FAILED") : "SKIPPED";
        if (event.requireGeofence && !within) {
          gpsErrors.push(`Bạn đang nằm ngoài bán kính cho phép (cách địa điểm sự kiện ${d.toFixed(0)} m).`);
        }
      }
    } else {
      geofenceResult = "SKIPPED";
    }

    const verificationStatus = gpsErrors.length === 0 ? "PASSED" : "FAILED";

    if (verificationStatus === "FAILED") {
      // No attendance record exists yet, so we cannot write a verification log
      // (it has a foreign key to attendance_records). Record the failed attempt
      // in the audit log and return a normal 400 with the GPS failure reasons.
      await logAudit({
        action: "ATTENDANCE_CHECK_IN_FAILED",
        entityType: "Event",
        entityId: event.id,
        newValues: {
          participantPhone: participant_phone,
          reasons: gpsErrors,
          accuracy,
          geofence: geofenceResult,
          distanceMeters,
        },
      });
      return json({ error: "Xác thực GPS không đạt", details: gpsErrors, verification: { status: "FAILED", geofence: geofenceResult, distanceMeters, accuracy } }, 400);
    }

    const reference = `ATT-${event.eventCode}-${Date.now().toString(36).toUpperCase()}`;

    const attendance = await withTx(async (tx) => {
      const [record] = await tx.insert(schemaAttendances).values({
        eventId: event.id,
        attendanceReference: reference,
        idempotencyKey: idempotency_key,
        participantName: participant_name,
        participantPhone: participant_phone,
        participantIdentifier: participant_identifier,
        participantOrganization: participant_organization,
        participantCategory: participant_category,
        checkinAt: now,
        checkinLatitude: latitude,
        checkinLongitude: longitude,
        checkinAccuracy: accuracy,
        checkinGpsTimestamp: new Date(gps_timestamp),
        checkinVerificationStatus: verificationStatus,
        attendanceStatus: "CHECKED_IN",
      }).returning();

      await tx.insert(schemaVerificationLogs).values({
        attendanceRecordId: record.id,
        stage: "CHECK_IN",
        latitude,
        longitude,
        accuracy,
        calculatedDistance: distanceMeters,
        geofenceResult: geofenceResult !== "FAILED",
        verificationResult: verificationStatus,
        failureReason: null,
      });

      if (custom_fields && typeof custom_fields === "object") {
        for (const [fieldId, value] of Object.entries(custom_fields)) {
          await tx.insert(schemaCFV).values({ attendanceRecordId: record.id, fieldId: fieldId, value: String(value) });
        }
      }

      return record;
    });

    await logAudit({ actorUserId: undefined, action: "ATTENDANCE_CHECK_IN", entityType: "AttendanceRecord", entityId: attendance.id, newValues: { reference: attendance.attendanceReference, phone: participant_phone } });

    return json({
      status: "checked_in",
      attendance_reference: attendance.attendanceReference,
      attendance_status: attendance.attendanceStatus,
      checkin_at: attendance.checkinAt,
      verification: { status: verificationStatus, geofence: geofenceResult, distanceMeters, accuracy },
      requires_checkout: true,
    });
  },
  { requireAuth: false }
);

export const POST = handler;
