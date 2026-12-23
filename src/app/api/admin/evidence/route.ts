import { NextRequest, NextResponse } from "next/server";
import { withHandler, json } from "@/app/api/_lib/route-helper";
import { requireAuth } from "@/lib/auth";
import { getEvidenceByStorageKey, getEvidenceById } from "@/db/repository";
import { getFileBuffer } from "@/lib/storage";

const handler = withHandler(
  async (req: NextRequest) => {
    await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") ?? "";
    const storageKey = searchParams.get("key") ?? "";
    if (!id && !storageKey) return json({ error: "Thiếu mã hoặc khóa minh chứng" }, 400);

    const evidence = id ? await getEvidenceById(id) : await getEvidenceByStorageKey(storageKey);
    if (!evidence) return json({ error: "Không tìm thấy minh chứng" }, 404);

    const file = await getFileBuffer(evidence.storageKey);
    if (!file) return json({ error: "Không có tệp" }, 404);

    const safeName = (evidence.originalFilename ?? "").replace(/["\r\n]/g, "") || evidence.id;
    return new NextResponse(new Blob([new Uint8Array(file.buffer)]), {
      status: 200,
      headers: {
        "content-type": file.mimeType,
        "content-disposition": `inline; filename="${safeName}"`,
        "cache-control": "private, no-store",
      },
    });
  },
  { requireAuth: true }
);

export const GET = handler;
