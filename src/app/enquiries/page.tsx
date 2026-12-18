import { AppShell } from "@/components/AppShell";
import { getStore } from "@/lib/store";
import { formatDateIN, formatINR } from "@/lib/format";
import { EnquiryStage } from "@/lib/types";

export const dynamic = "force-dynamic";

const STAGES: EnquiryStage[] = [
  "New",
  "Contacted",
  "Viewing",
  "Offer",
  "Won",
  "Lost",
];

export default function EnquiriesPage() {
  const store = getStore();

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Module 3 · Sales Pipeline
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Enquiries Board
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {STAGES.map((stage) => {
            const items = store.enquiries.filter((e) => e.stage === stage);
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
