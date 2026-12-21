"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { getStore } from "@/lib/store";
import { formatDateIN, formatINR } from "@/lib/format";
import { Enquiry, EnquiryStage } from "@/lib/types";

const STAGES: EnquiryStage[] = [
  "New",
  "Contacted",
  "Viewing",
  "Offer",
  "Won",
  "Lost",
];

export default function EnquiriesPage() {
  const { user, activeOrgId } = useAuth();
  const store = getStore();
  const [enquiries, setEnquiries] = useState<Enquiry[]>(store.enquiries);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setEnquiries(store.enquiries);
      setIsLive(false);
      return;
    }

    backendApi
      .listEnquiries()
      .then((res) => {
        const mapped: Enquiry[] = (res.data ?? []).map((row) => ({
          id: String(row.id),
          org_id: String(row.org_id ?? activeOrgId),
          contact_id: String(row.contact_id ?? ""),
          contact_name: String(row.contact_name ?? "Contact"),
          artwork_ids: [],
          source: String(row.source ?? "email") as Enquiry["source"],
          stage: String(row.stage ?? "New") as EnquiryStage,
          value_paise: Number(row.value_paise ?? 0),
          owner_name: "Team",
          notes: row.lost_reason ? String(row.lost_reason) : `Source: ${String(row.source ?? "direct")}`,
          next_follow_up_at: String(row.next_follow_up_at ?? ""),
          created_at: String(row.created_at ?? ""),
          updated_at: String(row.updated_at ?? ""),
        }));
        setEnquiries(mapped);
        setIsLive(true);
      })
      .catch(() => {
        setEnquiries(store.enquiries);
        setIsLive(false);
      });
  }, [user, activeOrgId]);

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Module 3 · Sales Pipeline {isLive ? "· Live" : "· Demo"}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Enquiries Board
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {STAGES.map((stage) => {
            const items = enquiries.filter((e) => e.stage === stage);
            return (
              <div
                key={stage}
                className="editorial-ivory rounded-xl p-3.5 flex flex-col gap-3 min-h-[280px]"
              >
                <div className="flex items-center justify-between border-b border-[rgba(108,122,137,0.15)] pb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1D252D]">
                    {stage}
                  </span>
                  <span className="text-xs text-[#6C7A89] font-medium">
                    {items.length}
                  </span>
                </div>

                {items.map((enq) => (
                  <div
                    key={enq.id}
                    className="bg-white border border-[rgba(108,122,137,0.18)] rounded-lg p-3 space-y-1.5 shadow-sm"
                  >
                    <p className="text-xs font-semibold text-[#1D252D]">
                      {enq.contact_name}
                    </p>
                    <p className="text-[11px] text-[#5A6775] line-clamp-2">
                      {enq.notes}
                    </p>
                    <div className="pt-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#1D252D]">
                        {formatINR(enq.value_paise)}
                      </span>
                      <span className="text-[#6C7A89]">
                        {formatDateIN(enq.next_follow_up_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
