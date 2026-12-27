"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { formatDateIN, formatINR } from "@/lib/format";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Frame,
  ReceiptIndianRupee,
  Users,
} from "lucide-react";

interface LiveDashboardData {
  artworks: { total: number; avg_completeness: number };
  enquiries: { open_count: number; pipeline_paise: string | number };
  invoices: { unpaid_count: number; due_paise: string | number };
  expiring_agreements: Array<{
    id: string;
    type: string;
    end_date: string;
    status: string;
  }>;
  recent_activity: Array<{
    id: string;
    actor_kind: string;
    entity_type: string;
    action: string;
    at: string;
  }>;
}

export default function DashboardPage() {
  const { user, activeOrgId } = useAuth();
  const [live, setLive] = useState<LiveDashboardData | null>(null);
  const [contactsCount, setContactsCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setLive(null);
      setContactsCount(0);
      return;
    }
    setLoading(true);
    Promise.all([
      backendApi.dashboard(),
      backendApi.listContacts().catch(() => ({ data: [] })),
    ])
      .then(([dashRes, contactsRes]) => {
        setLive(dashRes.data);
        setContactsCount((contactsRes.data ?? []).length);
      })
      .catch(() => {
        setLive(null);
        setContactsCount(0);
      })
      .finally(() => setLoading(false));
  }, [user, activeOrgId]);

  const artworkCount = live?.artworks.total ?? 0;
  const avgCompleteness = live?.artworks.avg_completeness ?? 0;
  const openEnquiriesCount = live?.enquiries.open_count ?? 0;
  const pipelinePaise = Number(live?.enquiries.pipeline_paise ?? 0);
  const unpaidCount = live?.invoices.unpaid_count ?? 0;
  const unpaidDuePaise = Number(live?.invoices.due_paise ?? 0);

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Editorial Header */}
        <div className="architectural-grid rounded-2xl border border-[rgba(108,122,137,0.18)] bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Gallery Operations · Overview {loading ? "· Loading..." : live ? "· Live" : ""}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D252D] mt-1">
              Every record ready in under a minute.
            </h1>
            <div className="mt-3 flex items-center gap-3 max-w-xs">
              <div className="flex-1 h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#10B981] rounded-full transition-all"
                  style={{ width: `${avgCompleteness}%` }}
                />
              </div>
              <span className="text-xs font-medium text-[#5A6775]">
                {avgCompleteness}% vault completeness
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/artworks"
              className="btn-elegant-dark px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Frame className="w-3.5 h-3.5" />
              <span>Add Artwork</span>
            </Link>
            <Link
              href="/sales"
              className="btn-elegant-outline px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ReceiptIndianRupee className="w-3.5 h-3.5" />
              <span>New Invoice</span>
            </Link>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Artwork Records</span>
              <Frame className="w-4 h-4 text-[#6C7A89]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {artworkCount}
            </p>
            <p className="text-xs text-[#10B981] mt-1">
              {avgCompleteness}% avg completeness (target ≥ 95%)
            </p>
          </div>

          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Open Enquiries</span>
              <Clock className="w-4 h-4 text-[#6C7A89]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {openEnquiriesCount}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Pipeline: {formatINR(pipelinePaise)}
            </p>
          </div>

          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Unpaid Invoices</span>
              <AlertCircle className="w-4 h-4 text-[#E85D4E]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {unpaidCount}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Total due: {formatINR(unpaidDuePaise)}
            </p>
          </div>

          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Private Directory</span>
              <Users className="w-4 h-4 text-[#6C7A89]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {contactsCount}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Artists, collectors & institutions
            </p>
          </div>
        </div>

        {/* Two Column Operational View */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="editorial-panel rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-semibold text-[#1D252D]">
                  Expiring Consignments & Agreements
                </h2>
                <Link
                  href="/consignments"
                  className="text-xs font-medium text-[#6C7A89] hover:text-[#1D252D] inline-flex items-center gap-1"
                >
                  Manage <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-[rgba(108,122,137,0.12)]">
                {!live || live.expiring_agreements.length === 0 ? (
                  <p className="py-3 text-xs text-[#5A6775]">
                    {user
                      ? "No agreements expiring within 30 days."
                      : "Sign in to view live agreements."}
                  </p>
                ) : (
                  live.expiring_agreements.map((agr) => (
                    <div
                      key={agr.id}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <p className="text-sm font-medium text-[#1D252D] capitalize">
                        {agr.type.replace("_", " ")}
                      </p>
                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {agr.status}
                        </span>
                        <p className="text-[11px] text-[#5A6775] mt-1">
                          Ends {formatDateIN(agr.end_date)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Append-only Activity Log */}
          <div className="editorial-panel rounded-xl p-6">
            <h2 className="font-display text-xl font-semibold text-[#1D252D] mb-4">
              Audit & Activity Log
            </h2>
            <div className="space-y-4">
              {!live || live.recent_activity.length === 0 ? (
                <p className="text-xs text-[#5A6775]">
                  {user ? "No recent activity yet." : "Sign in to view activity."}
                </p>
              ) : (
                live.recent_activity.map((log) => (
                  <div
                    key={log.id}
                    className="border-l-2 border-[#6C7A89] pl-3 py-0.5"
                  >
                    <p className="text-xs font-medium text-[#1D252D]">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-[#5A6775] mt-1">
                      {log.actor_kind} · {formatDateIN(log.at)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
