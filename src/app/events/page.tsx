"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { getStore } from "@/lib/store";
import { ArtEvent } from "@/lib/types";
import { formatDateIN } from "@/lib/format";
import { CalendarDays, CheckCircle2, Printer, UserCheck } from "lucide-react";

export default function EventsPage() {
  const { user, activeOrgId } = useAuth();
  const store = getStore();
  const [events, setEvents] = useState<ArtEvent[]>(store.events);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setEvents(store.events);
      setIsLive(false);
      return;
    }

    backendApi
      .listEvents()
      .then(async (res) => {
        const rows = res.data ?? [];
        const withGuests: ArtEvent[] = await Promise.all(
          rows.map(async (ev) => {
            const eventId = String(ev.id);
            const gRes = await backendApi.listEventGuests(eventId).catch(() => ({ data: [] }));
            return {
              id: eventId,
              org_id: String(ev.org_id ?? activeOrgId),
              name: String(ev.name ?? ""),
              type: String(ev.type ?? "opening") as ArtEvent["type"],
              starts_at: String(ev.starts_at ?? ""),
              venue: String(ev.venue ?? ""),
              note: ev.note ? String(ev.note) : undefined,
              artwork_ids: [],
              guests: (gRes.data ?? []).map((g) => ({
                id: String(g.id),
                contact_id: String(g.contact_id ?? ""),
                contact_name: String(g.display_name ?? "Guest"),
                email: Array.isArray(g.emails) ? String(g.emails[0] ?? "") : undefined,
                status: String(g.status ?? "Invited") as ArtEvent["guests"][number]["status"],
                plus_ones: Number(g.plus_ones ?? 0),
                checked_in_at: g.checked_in_at ? String(g.checked_in_at) : undefined,
                note: g.note ? String(g.note) : undefined,
              })),
            };
          })
        );
        setEvents(withGuests);
        setIsLive(true);
      })
      .catch(() => {
        setEvents(store.events);
        setIsLive(false);
      });
  }, [user, activeOrgId]);

  async function toggleCheckIn(eventId: string, guestId: string) {
    if (isLive) {
      await backendApi.checkInGuest(eventId, guestId).catch(() => {});
    }
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return {
          ...ev,
          guests: ev.guests.map((g) => {
            if (g.id !== guestId) return g;
            const nextStatus = isLive
              ? "Attended"
              : g.status === "Attended"
                ? "Confirmed"
                : "Attended";
            return {
              ...g,
              status: nextStatus,
              checked_in_at:
                nextStatus === "Attended"
                  ? new Date().toISOString()
                  : undefined,
            };
          }),
        };
      })
    );
  }

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(108,122,137,0.18)] pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Module 4 · Exhibitions & Previews {isLive ? "· Live" : "· Demo"}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
              Events & Guest Lists
            </h1>
          </div>
          <button
            onClick={() => window.print()}
            className="no-print btn-elegant-outline px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print A4 Guest List
          </button>
        </div>

        {events.length === 0 ? (
          <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
            No events scheduled yet.
          </div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="editorial-panel rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-[#F1F5F9] text-[#1D252D]">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#1D252D]">
                      {ev.name}
                    </h2>
                    <p className="text-xs text-[#5A6775]">
                      {ev.venue} · {formatDateIN(ev.starts_at)} ·{" "}
                      <span className="capitalize">{ev.type}</span>
                    </p>
                  </div>
                </div>
                <div className="text-xs text-[#5A6775]">
                  {ev.guests.filter((g) => g.status === "Attended").length} /{" "}
                  {ev.guests.length} Checked In
                </div>
              </div>

              <div className="divide-y divide-[rgba(108,122,137,0.12)]">
                {ev.guests.map((g) => (
                  <div
                    key={g.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#1D252D]">
                        {g.contact_name}
                        {g.plus_ones > 0 && (
                          <span className="ml-2 text-xs text-[#6C7A89]">
                            (+{g.plus_ones})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#5A6775]">
                        {g.email} {g.note ? `· ${g.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          g.status === "Attended"
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : "bg-[#F1F5F9] text-[#1D252D]"
                        }`}
                      >
                        {g.status}
                      </span>
                      <button
                        onClick={() => toggleCheckIn(ev.id, g.id)}
                        className="no-print btn-elegant-outline px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        {g.status === "Attended" ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                            Checked In
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Check In
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
