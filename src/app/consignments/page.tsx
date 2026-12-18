import { AppShell } from "@/components/AppShell";
import { getStore } from "@/lib/store";
import { formatDateIN, formatINR } from "@/lib/format";
import { FileSignature, CheckCircle2, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default function ConsignmentsPage() {
  const store = getStore();

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Module 2 · Agreements & Settlements
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Consignments & Representation
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {store.agreements.map((agr) => {
            const linkedWorks = store.artworks.filter((a) =>
              agr.artwork_ids.includes(a.id)
            );
            return (
              <div key={agr.id} className="editorial-panel rounded-xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-[#F1F5F9] text-[#1D252D]">
                      <FileSignature className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#1D252D]">
                        {agr.counterparty_name}
                      </h2>
                      <p className="text-xs text-[#5A6775] capitalize">
                        {agr.type.replace("_", " ")} · {agr.commission_pct}%
                        commission · {formatDateIN(agr.start_date)} to{" "}
                        {formatDateIN(agr.end_date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-[#ECFDF5] text-[#047857]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {agr.status}
                    </span>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-[#F1F5F9] text-[#1D252D]">
                      <Clock className="w-3.5 h-3.5" />
                      {agr.signed ? "Signed PDF" : "Unsigned"}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#5A6775] mt-4 editorial-ivory p-3 rounded-lg">
                  {agr.terms}
                </p>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-[#1D252D] mb-2">
                    Linked Artworks & Artist Settlement Share
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {linkedWorks.map((w) => {
                      const artistShare = Math.round(
                        (w.price_paise * (100 - agr.commission_pct)) / 100
                      );
                      return (
                        <div
                          key={w.id}
                          className="border border-[rgba(108,122,137,0.18)] rounded-lg p-3 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#1D252D]">
                              {w.title}
                            </p>
                            <p className="text-[#5A6775]">{w.inventory_no}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-[#1D252D]">
                              {formatINR(artistShare)}
                            </p>
                            <p className="text-[11px] text-[#5A6775]">
                              Artist share ({100 - agr.commission_pct}%)
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
