import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { getStore } from "@/lib/store";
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

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const store = getStore();
  const avgCompleteness = Math.round(
    store.artworks.reduce((sum, a) => sum + a.completeness_pct, 0) /
      Math.max(1, store.artworks.length)
  );
  const unpaidInvoices = store.salesDocuments.filter(
    (d) => d.payment_status === "Unpaid" || d.payment_status === "Part-paid"
  );
  const openEnquiries = store.enquiries.filter(
    (e) => e.stage !== "Won" && e.stage !== "Lost"
  );

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-8">
        {/* Editorial Header */}
        <div className="architectural-grid rounded-2xl border border-[rgba(108,122,137,0.18)] bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Gallery Operations · Overview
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
              {store.artworks.length}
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
              {openEnquiries.length}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Pipeline:{" "}
              {formatINR(
                openEnquiries.reduce((sum, e) => sum + e.value_paise, 0)
              )}
            </p>
          </div>

          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Unpaid Invoices</span>
              <AlertCircle className="w-4 h-4 text-[#E85D4E]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {unpaidInvoices.length}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Total due:{" "}
              {formatINR(
                unpaidInvoices.reduce((sum, d) => sum + d.total_paise, 0)
              )}
            </p>
          </div>

          <div className="editorial-panel rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-[#5A6775]">
              <span>Private Directory</span>
              <Users className="w-4 h-4 text-[#6C7A89]" />
            </div>
            <p className="font-display text-3xl font-semibold text-[#1D252D] mt-2">
              {store.contacts.length}
            </p>
            <p className="text-xs text-[#5A6775] mt-1">
              Artists, collectors & institutions
            </p>
          </div>
        </div>

        {/* Two Column Operational View */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Follow-ups & Expiring Consignments */}
          <div className="lg:col-span-2 space-y-6">
            <div className="editorial-panel rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-semibold text-[#1D252D]">
                  Follow-ups Due & Recent Enquiries
                </h2>
                <Link
                  href="/enquiries"
                  className="text-xs font-medium text-[#6C7A89] hover:text-[#1D252D] inline-flex items-center gap-1"
                >
                  View board <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-[rgba(108,122,137,0.12)]">
                {store.enquiries.map((enq) => (
                  <div
                    key={enq.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#1D252D]">
                        {enq.contact_name}
                      </p>
                      <p className="text-xs text-[#5A6775] mt-0.5">
                        {enq.notes}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F1F5F9] text-[#1D252D]">
                        {enq.stage}
                      </span>
                      <p className="text-[11px] text-[#5A6775] mt-1">
                        Due {formatDateIN(enq.next_follow_up_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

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
                {store.agreements.map((agr) => (
                  <div
                    key={agr.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#1D252D]">
                        {agr.counterparty_name} ·{" "}
                        <span className="capitalize">
                          {agr.type.replace("_", " ")}
                        </span>
                      </p>
                      <p className="text-xs text-[#5A6775] mt-0.5">
                        {agr.commission_pct}% commission · {agr.artwork_ids.length}{" "}
                        artwork(s)
                      </p>
                    </div>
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
                ))}
              </div>
            </div>
          </div>

          {/* Append-only Activity Log */}
          <div className="editorial-panel rounded-xl p-6">
            <h2 className="font-display text-xl font-semibold text-[#1D252D] mb-4">
              Audit & Activity Log
            </h2>
            <div className="space-y-4">
              {store.activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="border-l-2 border-[#6C7A89] pl-3 py-0.5"
                >
                  <p className="text-xs font-medium text-[#1D252D]">
                    {log.action}
                  </p>
                  <p className="text-[11px] text-[#5A6775] mt-1">
                    {log.actor_name} ({log.actor_kind}) ·{" "}
                    {formatDateIN(log.at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
