import { NextRequest } from "next/server";
import { z } from "zod";
import { withHandler, json, validateBody } from "@/app/api/_lib/route-helper";
import { eventCodeSchema } from "@/app/api/_lib/schemas";
import { getEventByCode, searchEventAttendance } from "@/db/repository";

const lookupSchema = z.object({
  query: z.string().trim().min(1, "Vui lòng nhập họ tên hoặc mã tham chiếu").max(200),
});

/**
 * POST /api/events/[code]/check-out/lookup
 *
 * Lets a participant verify whether they checked in before starting the
 * checkout (evidence photo + GPS) steps. Accepts a name, attendance reference,
 * phone number or participant identifier.
 */
const handler = withHandler(
  async (req: NextRequest, { params }: any) => {
    const { code } = await params;
    eventCodeSchema.parse({ code });

    const { query } = await validateBody(req, lookupSchema);

    const event = await getEventByCode(code);
    if (!event) return json({ error: "Không tìm thấy sự kiện" }, 404);

    if (event.status !== "OPEN") {
      return json({ error: "Sự kiện chưa mở", status: event.status }, 409);
    }

    const now = new Date();
    const checkoutStart = event.checkoutStartAt ? new Date(event.checkoutStartAt) : null;
    const checkoutEnd = event.checkoutEndAt ? new Date(event.checkoutEndAt) : null;
    if (!checkoutStart || !checkoutEnd) {
      return json({ error: "Sự kiện chưa cấu hình khung giờ điểm danh ra" }, 409);
    }
    if (now < checkoutStart || now > checkoutEnd) {
      return json({ error: "Chưa đến hoặc đã hết khung giờ điểm danh ra", stage: "checkout" }, 409);
    }

    const records = await searchEventAttendance(event.id, query);

    // Only expose the minimal fields needed to confirm the check-in.
    const matches = records.map((r) => ({
      reference: r.attendanceReference,
      participantName: r.participantName,
      participantIdentifier: r.participantIdentifier,
      attendanceStatus: r.attendanceStatus,
      checkinAt: r.checkinAt,
      checkoutAt: r.checkoutAt,
    }));

    return json({ matches });
  },
  { requireAuth: false }
);

export const POST = handler;
