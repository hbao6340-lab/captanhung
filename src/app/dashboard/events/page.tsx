"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import { postJson } from "@/lib/api";
import Link from "next/link";
import QRCode from "qrcode";
import { ATTENDANCE_STATUS_LABELS, EVENT_STATUS_LABELS, labelOf } from "@/lib/labels";

type EventRow = {
  id: string;
  eventCode: string;
  title: string;
  status: string;
  checkinStartAt: string;
  checkinEndAt: string;
  checkoutStartAt: string | null;
  checkoutEndAt: string | null;
  venueName: string | null;
  _count?: { attendance_records: number };
};

const ARCHIVED_STATUS = "CANCELLED";

const ACTION_LABELS: Record<string, string> = {
  publish: "xuất bản",
  open: "mở",
  pause: "tạm dừng",
  close: "đóng",
  reopen: "mở lại",
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

function getEventUrl(eventCode: string): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return `${window.location.origin.replace("vercel.app", "vercel.app")}/event/${eventCode}`;
  }
  return `https://captanhung.vercel.app/event/${eventCode}`;
}

type QrCodeCache = { [eventCode: string]: string };
const qrCache: QrCodeCache = {};

async function generateQrCode(eventCode: string): Promise<string> {
  if (qrCache[eventCode]) return qrCache[eventCode];
  const url = getEventUrl(eventCode);
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 200,
      margin: 2,
      color: {
        dark: "#111827",
        light: "#ffffff",
      },
    });
    qrCache[eventCode] = dataUrl;
    return dataUrl;
  } catch {
    return "";
  }
}

type QrCodeCellProps = { eventCode: string };
function QrCodeCell({ eventCode }: QrCodeCellProps) {
  const [qrData, setQrData] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    generateQrCode(eventCode).then((data) => {
      setQrData(data);
      setLoading(false);
    });
  }, [eventCode]);

  if (loading) return <div className="h-12 w-12 animate-pulse rounded bg-gray-100 flex items-center justify-center text-xs text-gray-400">QR</div>;
  if (!qrData) return <div className="h-12 w-12 flex items-center justify-center text-xs text-gray-400">–</div>;

  return (
    <div className="flex flex-col items-center gap-1">
      <img src={qrData} alt="Mã QR" className="h-10 w-10" />
      <button
        onClick={() => {
          navigator.clipboard.writeText(getEventUrl(eventCode));
        }}
        className="text-[10px] text-indigo-600 hover:underline px-1"
        title="Sao chép liên kết sự kiện"
      >
        Sao chép liên kết
      </button>
    </div>
  );
}

async function responseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data?.error ?? fallback;
  } catch {
    return fallback;
  }
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEvents = useCallback(async (archived: boolean) => {
    setLoading(true);
    setError("");
    try {
      const url = archived ? `/api/admin/events?status=${ARCHIVED_STATUS}` : "/api/admin/events";
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Không thể tải danh sách sự kiện");
      setEvents(data.events ?? []);
    } catch (e) {
      setEvents([]);
      setError(e instanceof Error ? e.message : "Không thể tải danh sách sự kiện");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(showArchived);
  }, [loadEvents, showArchived]);

  async function changeStatus(id: string, action: string) {
    if (!confirm(`Bạn có chắc muốn ${actionLabel(action)} sự kiện này?`)) return;
    setBusyId(id);
    try {
      const res = await postJson(`/api/admin/events/${id}/${action}`, {});
      if (!res.ok) {
        alert(await responseError(res, `Không thể ${actionLabel(action)} sự kiện`));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Thao tác thất bại");
    } finally {
      setBusyId(null);
    }
  }

  async function archiveEvent(event: EventRow) {
    if (!confirm(`Lưu trữ "${event.title}"?\n\nSự kiện sẽ bị xóa khỏi danh sách đang hoạt động và liên kết công khai sẽ ngừng hoạt động. Bạn có thể khôi phục sau từ "Xem đã lưu trữ".`)) return;
    setBusyId(event.id);
    try {
      const res = await postJson(`/api/admin/events/${event.id}/archive`, {});
      if (!res.ok) {
        alert(await responseError(res, "Không thể lưu trữ sự kiện"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Không thể lưu trữ sự kiện");
    } finally {
      setBusyId(null);
    }
  }

  async function restoreEvent(event: EventRow) {
    if (!confirm(`Khôi phục "${event.title}"?\n\nSự kiện sẽ trở lại danh sách đang hoạt động ở trạng thái Bản nháp và có thể xuất bản/mở lại.`)) return;
    setBusyId(event.id);
    try {
      const res = await postJson(`/api/admin/events/${event.id}/restore`, {});
      if (!res.ok) {
        alert(await responseError(res, "Không thể khôi phục sự kiện"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Không thể khôi phục sự kiện");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteEvent(event: EventRow) {
    if (!confirm(`Xóa vĩnh viễn "${event.title}"?\n\nThao tác này không thể hoàn tác. Toàn bộ bản ghi điểm danh, trường tùy chỉnh, minh chứng và nhật ký xác thực của sự kiện này cũng sẽ bị xóa.`)) return;
    setBusyId(event.id);
    try {
      const res = await fetch(`/api/admin/events/${event.id}`, { method: "DELETE" });
      if (!res.ok) {
        alert(await responseError(res, "Không thể xóa sự kiện"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Không thể xóa sự kiện");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Quản lý sự kiện</h2>
          <p className="text-gray-600 mt-1">
            {showArchived ? "Sự kiện đã lưu trữ. Khôi phục sự kiện để đưa vào hoạt động trở lại." : "Tạo, xuất bản, mở, tạm dừng, đóng hoặc lưu trữ sự kiện."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 font-medium hover:bg-gray-50"
          >
            {showArchived ? "Quay lại sự kiện đang hoạt động" : "Xem đã lưu trữ"}
          </button>
          <Link href="/dashboard/events/create" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-white font-semibold hover:bg-indigo-700">Tạo sự kiện</Link>
        </div>
      </div>

      {error ? (
        <div className="py-8 text-center text-red-600">{error}</div>
      ) : loading ? (
        <div className="py-8 text-center text-gray-500">Đang tải sự kiện…</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Sự kiện</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Mã</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Mã QR</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Ngày / khung giờ</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Địa điểm</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Trạng thái</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Lượt điểm danh</th>
                <th className="px-4 py-3 text-right text-gray-500 font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {events.length > 0 ? (
                events.map((e) => {
                  const archived = e.status === ARCHIVED_STATUS;
                  const disabled = busyId === e.id;
                  return (
                    <tr key={e.id}>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/events/${e.id}`} className="font-medium text-gray-900 hover:text-indigo-600">{e.title}</Link>
                      </td>
                      <td className="px-4 py-3 text-gray-800 font-mono text-xs">{e.eventCode}</td>
                      <td className="px-4 py-3">
                        {archived ? <span className="text-xs text-gray-400">—</span> : <QrCodeCell eventCode={e.eventCode} />}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <div>{new Date(e.checkinStartAt).toLocaleDateString("vi-VN")}</div>
                        <div className="text-xs text-gray-400 mt-1">Vào: {new Date(e.checkinStartAt).toLocaleTimeString("vi-VN", {hour:"2-digit",minute:"2-digit"})}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{e.venueName ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          archived ? "bg-gray-200 text-gray-700" :
                          e.status === "OPEN" ? "bg-green-100 text-green-700" :
                          e.status === "UPCOMING" ? "bg-blue-100 text-blue-700" :
                          e.status === "PAUSED" ? "bg-yellow-100 text-yellow-700" :
                          e.status === "CLOSED" ? "bg-red-100 text-red-700" :
                          "bg-gray-100 text-gray-600"
                        }`}>{archived ? "Đã lưu trữ" : labelOf(EVENT_STATUS_LABELS, e.status)}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-900">{e._count?.attendance_records ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                          {archived ? (
                            <>
                              <button disabled={disabled} onClick={() => restoreEvent(e)} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Khôi phục</button>
                              <button disabled={disabled} onClick={() => deleteEvent(e)} className="text-xs text-red-600 hover:underline disabled:opacity-50">Xóa vĩnh viễn</button>
                            </>
                          ) : (
                            <>
                              {e.status === "DRAFT" && (
                                <button disabled={disabled} onClick={() => changeStatus(e.id, "publish")} className="text-xs text-green-600 hover:underline disabled:opacity-50">Xuất bản</button>
                              )}
                              {e.status === "UPCOMING" && (
                                <button disabled={disabled} onClick={() => changeStatus(e.id, "open")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Mở</button>
                              )}
                              {e.status === "OPEN" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "pause")} className="text-xs text-yellow-700 hover:underline disabled:opacity-50">Tạm dừng</button>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "close")} className="text-xs text-red-600 hover:underline disabled:opacity-50">Đóng</button>
                                </>
                              )}
                              {e.status === "PAUSED" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "open")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Mở</button>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "close")} className="text-xs text-red-600 hover:underline disabled:opacity-50">Đóng</button>
                                </>
                              )}
                              {e.status === "CLOSED" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "reopen")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Mở lại</button>
                                </>
                              )}
                              <button disabled={disabled} onClick={() => archiveEvent(e)} className="text-xs text-gray-500 hover:text-red-600 hover:underline disabled:opacity-50">Lưu trữ</button>
                            </>
                          )}
                          <Link href={`/dashboard/events/${e.id}`} className="text-xs text-gray-600 hover:underline">Xem</Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">{showArchived ? "Chưa có sự kiện lưu trữ." : "Chưa có sự kiện nào. Hãy tạo sự kiện đầu tiên."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
