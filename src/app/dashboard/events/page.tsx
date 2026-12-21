"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useState } from "react";
import { postJson } from "@/lib/api";
import Link from "next/link";
import QRCode from "qrcode";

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
      <img src={qrData} alt="QR code" className="h-10 w-10" />
      <button
        onClick={() => {
          navigator.clipboard.writeText(getEventUrl(eventCode));
        }}
        className="text-[10px] text-indigo-600 hover:underline px-1"
        title="Copy event link"
      >
        Copy link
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
      if (!res.ok) throw new Error(data?.error ?? "Failed to load events");
      setEvents(data.events ?? []);
    } catch (e) {
      setEvents([]);
      setError(e instanceof Error ? e.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(showArchived);
  }, [loadEvents, showArchived]);

  async function changeStatus(id: string, action: string) {
    if (!confirm(`Are you sure you want to ${action} this event?`)) return;
    setBusyId(id);
    try {
      const res = await postJson(`/api/admin/events/${id}/${action}`, {});
      if (!res.ok) {
        alert(await responseError(res, `Failed to ${action}`));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function archiveEvent(event: EventRow) {
    if (!confirm(`Archive "${event.title}"?\n\nIt will be removed from the active events list and its public link will stop working. You can restore it later from "Show archived".`)) return;
    setBusyId(event.id);
    try {
      const res = await postJson(`/api/admin/events/${event.id}/archive`, {});
      if (!res.ok) {
        alert(await responseError(res, "Failed to archive event"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to archive event");
    } finally {
      setBusyId(null);
    }
  }

  async function restoreEvent(event: EventRow) {
    if (!confirm(`Restore "${event.title}"?\n\nIt will be returned to the active list as a DRAFT event and can be published/opened again.`)) return;
    setBusyId(event.id);
    try {
      const res = await postJson(`/api/admin/events/${event.id}/restore`, {});
      if (!res.ok) {
        alert(await responseError(res, "Failed to restore event"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to restore event");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteEvent(event: EventRow) {
    if (!confirm(`Permanently delete "${event.title}"?\n\nThis cannot be undone. All attendance records, custom fields, evidence and verification logs for this event will also be deleted.`)) return;
    setBusyId(event.id);
    try {
      const res = await fetch(`/api/admin/events/${event.id}`, { method: "DELETE" });
      if (!res.ok) {
        alert(await responseError(res, "Failed to delete event"));
        return;
      }
      await loadEvents(showArchived);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete event");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Event management</h2>
          <p className="text-gray-600 mt-1">
            {showArchived ? "Archived events. Restore an event to make it active again." : "Create, publish, open, pause, close, or archive events."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 font-medium hover:bg-gray-50"
          >
            {showArchived ? "Back to active events" : "Show archived"}
          </button>
          <Link href="/dashboard/events/create" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-white font-semibold hover:bg-indigo-700">Create event</Link>
        </div>
      </div>

      {error ? (
        <div className="py-8 text-center text-red-600">{error}</div>
      ) : loading ? (
        <div className="py-8 text-center text-gray-500">Loading events…</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Event</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Code</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">QR Code</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Date / windows</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Venue</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Status</th>
                <th className="px-4 py-3 text-left text-gray-500 font-medium">Check-ins</th>
                <th className="px-4 py-3 text-right text-gray-500 font-medium">Actions</th>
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
                        <div>{new Date(e.checkinStartAt).toLocaleDateString()}</div>
                        <div className="text-xs text-gray-400 mt-1">In: {new Date(e.checkinStartAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</div>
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
                        }`}>{archived ? "ARCHIVED" : e.status}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-900">{e._count?.attendance_records ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                          {archived ? (
                            <>
                              <button disabled={disabled} onClick={() => restoreEvent(e)} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Restore</button>
                              <button disabled={disabled} onClick={() => deleteEvent(e)} className="text-xs text-red-600 hover:underline disabled:opacity-50">Delete permanently</button>
                            </>
                          ) : (
                            <>
                              {e.status === "DRAFT" && (
                                <button disabled={disabled} onClick={() => changeStatus(e.id, "publish")} className="text-xs text-green-600 hover:underline disabled:opacity-50">Publish</button>
                              )}
                              {e.status === "UPCOMING" && (
                                <button disabled={disabled} onClick={() => changeStatus(e.id, "open")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Open</button>
                              )}
                              {e.status === "OPEN" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "pause")} className="text-xs text-yellow-700 hover:underline disabled:opacity-50">Pause</button>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "close")} className="text-xs text-red-600 hover:underline disabled:opacity-50">Close</button>
                                </>
                              )}
                              {e.status === "PAUSED" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "open")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Open</button>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "close")} className="text-xs text-red-600 hover:underline disabled:opacity-50">Close</button>
                                </>
                              )}
                              {e.status === "CLOSED" && (
                                <>
                                  <button disabled={disabled} onClick={() => changeStatus(e.id, "reopen")} className="text-xs text-indigo-600 hover:underline disabled:opacity-50">Reopen</button>
                                </>
                              )}
                              <button disabled={disabled} onClick={() => archiveEvent(e)} className="text-xs text-gray-500 hover:text-red-600 hover:underline disabled:opacity-50">Archive</button>
                            </>
                          )}
                          <Link href={`/dashboard/events/${e.id}`} className="text-xs text-gray-600 hover:underline">View</Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">{showArchived ? "No archived events." : "No events yet. Create your first event."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
