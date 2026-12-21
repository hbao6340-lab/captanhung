import { NextRequest } from "next/server";
import { withHandler, json } from "@/app/api/_lib/route-helper";
import { requireAuth } from "@/lib/auth";
import { getEventById, updateEvent, createAuditLog } from "@/db/repository";

/**
 * Soft-archive an event. Archived events are stored with status CANCELLED so
 * they disappear from the active admin list and public page, while keeping
 * their attendance data intact for a later restore.
 */
const handler = withHandler(
  async (req: NextRequest, { params }: any) => {
    const user = await requireAuth();
    const { id } = await params;
    const event = await getEventById(id);
    if (!event) return json({ error: "Không tìm thấy sự kiện" }, 404);
    if (event.status === "CANCELLED") return json({ event });

    const updated = await updateEvent(id, { status: "CANCELLED", closed_at: new Date() });
    await createAuditLog({
      actorUserId: user.id,
      action: "EVENT_ARCHIVE",
      entityType: "Event",
      entityId: id,
      oldValues: { status: event.status },
      newValues: { status: "CANCELLED" },
    });
    return json({ event: updated });
  },
  { requireAuth: true }
);

export const POST = handler;
