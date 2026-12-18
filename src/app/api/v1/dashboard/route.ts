import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET() {
  const store = getStore();
  const avgCompleteness =
    store.artworks.length > 0
      ? Math.round(
          store.artworks.reduce((sum, a) => sum + a.completeness_pct, 0) /
            store.artworks.length
        )
      : 0;

  return NextResponse.json({
    data: {
      org: store.org,
      stats: {
        artworks_count: store.artworks.length,
        available_count: store.artworks.filter((a) => a.status === "Available").length,
        contacts_count: store.contacts.length,
        open_enquiries: store.enquiries.filter(
          (e) => e.stage !== "Won" && e.stage !== "Lost"
        ).length,
        unpaid_invoices: store.salesDocuments.filter(
          (d) => d.payment_status === "Unpaid" || d.payment_status === "Part-paid"
        ).length,
        avg_completeness: avgCompleteness,
      },
      activity_logs: store.activityLogs.slice(0, 10),
    },
  });
}
