import { NextRequest } from "next/server";
import { withHandler, json } from "@/app/api/_lib/route-helper";
import { requireAuth } from "@/lib/auth";
import { getEventById, updateEvent, createAuditLog } from "@/db/repository";

/**
 * Restore an archived event back to DRAFT so it can be published and opened
 * again from the events listing.
 */
const handler = withHandler(
  async (req: NextRequest, { params }: any) => {
    const user = await requireAuth();
    const { id } = await params;
    const event = await getEventById(id);
    if (!event) return json({ error: "Không tìm thấy sự kiện" }, 404);
    if (event.status !== "CANCELLED") return json({ error: "Sự kiện chưa được lưu trữ" }, 409);

    const updated = await updateEvent(id, { status: "DRAFT", closed_at: null });
    await createAuditLog({
      actorUserId: user.id,
      action: "EVENT_RESTORE",
      entityType: "Event",
      entityId: id,
      oldValues: { status: "CANCELLED" },
      newValues: { status: "DRAFT" },
    });
    return json({ event: updated });
  },
  { requireAuth: true }
);

export const POST = handler;
