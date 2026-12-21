"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { getStore } from "@/lib/store";
import { Contact } from "@/lib/types";
import { Mail, Phone, MapPin, CheckCircle2, XCircle, Search } from "lucide-react";

export default function ContactsPage() {
  const { user, activeOrgId } = useAuth();
  const store = getStore();
  const [contacts, setContacts] = useState<Contact[]>(store.contacts);
  const [q, setQ] = useState("");
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      const needle = q.trim().toLowerCase();
      setContacts(
        needle
          ? store.contacts.filter((c) =>
              c.display_name.toLowerCase().includes(needle)
            )
          : store.contacts
      );
      setIsLive(false);
      return;
    }

    backendApi
      .listContacts(q.trim() || undefined)
      .then((res) => {
        const mapped: Contact[] = (res.data ?? []).map((row) => ({
          id: String(row.id),
          org_id: String(row.org_id ?? activeOrgId),
          kind: (row.kind === "organisation" ? "organisation" : "person") as Contact["kind"],
          display_name: String(row.display_name ?? ""),
          emails: Array.isArray(row.emails) ? (row.emails as string[]) : [],
          phones: Array.isArray(row.phones) ? (row.phones as string[]) : [],
          occupation: row.occupation ? String(row.occupation) : undefined,
          city: row.city ? String(row.city) : undefined,
          country: row.country ? String(row.country) : "India",
          tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
          marketing_consent: { granted: false },
          created_at: String(row.created_at ?? ""),
          updated_at: String(row.updated_at ?? ""),
        }));
        setContacts(mapped);
        setIsLive(true);
      })
      .catch(() => {
        setContacts(store.contacts);
        setIsLive(false);
      });
  }, [user, activeOrgId, q]);

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(108,122,137,0.18)] pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Module 3 · Private Directory (DPDP 2023 Ready) {isLive ? "· Live" : "· Demo"}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
              Contacts Directory
            </h1>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6C7A89] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search contacts..."
              className="editorial-input w-full pl-9 pr-3 py-1.5 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="editorial-panel rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[rgba(108,122,137,0.18)] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#5A6775]">
                  <th className="py-3.5 px-5 font-medium">Name & Role</th>
                  <th className="py-3.5 px-5 font-medium">Contact</th>
                  <th className="py-3.5 px-5 font-medium">Location</th>
                  <th className="py-3.5 px-5 font-medium">Tags</th>
                  <th className="py-3.5 px-5 font-medium">Marketing Consent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(108,122,137,0.12)]">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-4 px-5">
                      <p className="font-medium text-[#1D252D]">
                        {c.display_name}
                      </p>
                      <p className="text-xs text-[#5A6775]">
                        {c.occupation ?? "—"} ·{" "}
                        <span className="capitalize">{c.kind}</span>
                      </p>
                    </td>
                    <td className="py-4 px-5 text-xs text-[#5A6775] space-y-1">
                      {c.emails[0] && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" />
                          <span>{c.emails[0]}</span>
                        </div>
                      )}
                      {c.phones[0] && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5" />
                          <span>{c.phones[0]}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 text-xs text-[#5A6775]">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {c.city ? `${c.city}, ` : ""}
                          {c.country}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap gap-1.5">
                        {c.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-full text-[11px] bg-[#F1F5F9] text-[#1D252D]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-xs">
                      {c.marketing_consent.granted ? (
                        <span className="inline-flex items-center gap-1 text-[#047857] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Granted ({c.marketing_consent.method})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#5A6775]">
                          <XCircle className="w-3.5 h-3.5" />
                          No consent
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
