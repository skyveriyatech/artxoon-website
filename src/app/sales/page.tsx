"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { API_BASE, backendApi } from "@/lib/api";
import { getStore } from "@/lib/store";
import { SalesDocument } from "@/lib/types";
import { amountInWordsINR, formatDateIN, formatINR } from "@/lib/format";
import { Download, Lock, ReceiptIndianRupee } from "lucide-react";

export default function SalesPage() {
  const { user, activeOrgId } = useAuth();
  const store = getStore();
  const [docs, setDocs] = useState<SalesDocument[]>(store.salesDocuments);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setDocs(store.salesDocuments);
      setIsLive(false);
      return;
    }

    backendApi
      .listSalesDocuments()
      .then((res) => {
        const mapped: SalesDocument[] = (res.data ?? []).map((row) => ({
          id: String(row.id),
          org_id: String(row.org_id ?? activeOrgId),
          doc_type: String(row.doc_type ?? "tax_invoice") as SalesDocument["doc_type"],
          number: String(row.number ?? "DRAFT"),
          fy: String(row.fy ?? "2026-27"),
          buyer_contact_id: String(row.buyer_contact_id ?? ""),
          buyer_name: String(row.buyer_name ?? "Buyer"),
          buyer_gstin: row.buyer_gstin ? String(row.buyer_gstin) : undefined,
          place_of_supply: String(row.place_of_supply ?? ""),
          place_of_supply_name: String(row.place_of_supply ?? "—"),
          issue_date: String(row.issue_date ?? ""),
          due_date: String(row.due_date ?? ""),
          subtotal_paise: Number(row.subtotal_paise ?? 0),
          tax_paise: Number(row.tax_paise ?? 0),
          total_paise: Number(row.total_paise ?? 0),
          status: row.locked_at ? "Issued" : "Draft",
          payment_status: String(row.status ?? "Unpaid") as SalesDocument["payment_status"],
          locked_at: row.locked_at ? String(row.locked_at) : undefined,
          lines: [],
          payments: [],
          created_at: String(row.created_at ?? ""),
        }));
        setDocs(mapped);
        setIsLive(true);
      })
      .catch(() => {
        setDocs(store.salesDocuments);
        setIsLive(false);
      });
  }, [user, activeOrgId]);

  function exportAccountantCSV() {
    if (isLive) {
      window.open(`${API_BASE}/sales-documents/export`, "_blank");
      return;
    }
    const headers = [
      "Doc Type",
      "Number",
      "FY",
      "Issue Date",
      "Buyer",
      "Buyer GSTIN",
      "Place of Supply",
      "Taxable (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Total (INR)",
      "Payment Status",
    ];
    const rows = docs.map((d) => {
      const cgst = d.lines.reduce((s, l) => s + l.cgst_paise, 0);
      const sgst = d.lines.reduce((s, l) => s + l.sgst_paise, 0);
      const igst = d.lines.reduce((s, l) => s + l.igst_paise, 0);
      return [
        d.doc_type,
        d.number,
        d.fy,
        d.issue_date,
        `"${d.buyer_name}"`,
        d.buyer_gstin ?? "",
        d.place_of_supply_name,
        Math.round(d.subtotal_paise / 100),
        Math.round(cgst / 100),
        Math.round(sgst / 100),
        Math.round(igst / 100),
        Math.round(d.total_paise / 100),
        d.payment_status,
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "artxoon-gst-export-2026-27.csv";
    a.click();
  }

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(108,122,137,0.18)] pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Module 5 · Quotations, Proforma & Tax Invoices {isLive ? "· Live" : "· Demo"}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
              Sales & GST Invoicing
            </h1>
          </div>
          <button
            onClick={exportAccountantCSV}
            className="btn-elegant-outline px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Accountant GST Export (CSV)
          </button>
        </div>

        <div className="space-y-4">
          {docs.length === 0 ? (
            <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
              No sales documents yet.
            </div>
          ) : (
            docs.map((doc) => {
              const cgst = doc.lines.reduce((s, l) => s + l.cgst_paise, 0);
              const sgst = doc.lines.reduce((s, l) => s + l.sgst_paise, 0);
              const igst = doc.lines.reduce((s, l) => s + l.igst_paise, 0);
              return (
                <div key={doc.id} className="editorial-panel rounded-xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-lg bg-[#F1F5F9] text-[#1D252D]">
                        <ReceiptIndianRupee className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-xl font-semibold text-[#1D252D]">
                            {doc.number}
                          </h2>
                          {doc.locked_at && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#5A6775] bg-[#F1F5F9] px-2 py-0.5 rounded-full">
                              <Lock className="w-3 h-3" /> Locked
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5A6775] capitalize">
                          {doc.doc_type.replace("_", " ")} · {doc.buyer_name} ·
                          Place of Supply: {doc.place_of_supply_name} (
                          {doc.place_of_supply})
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-2xl font-semibold text-[#1D252D]">
                        {formatINR(doc.total_paise)}
                      </p>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          doc.payment_status === "Paid"
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : "bg-[#FEF2F2] text-[#B91C1C]"
                        }`}
                      >
                        {doc.payment_status}
                      </span>
                    </div>
                  </div>

                  <div className="editorial-ivory rounded-lg p-3 text-xs grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <span className="text-[#5A6775]">Issue Date</span>
                      <p className="font-medium text-[#1D252D]">
                        {formatDateIN(doc.issue_date)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#5A6775]">Taxable Value</span>
                      <p className="font-medium text-[#1D252D]">
                        {formatINR(doc.subtotal_paise)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#5A6775]">CGST + SGST</span>
                      <p className="font-medium text-[#1D252D]">
                        {formatINR(cgst + sgst)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#5A6775]">IGST</span>
                      <p className="font-medium text-[#1D252D]">
                        {formatINR(igst)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#5A6775]">Total GST</span>
                      <p className="font-medium text-[#1D252D]">
                        {formatINR(doc.tax_paise)}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#5A6775]">
                    <span className="font-medium text-[#1D252D]">
                      Amount in words:
                    </span>{" "}
                    {amountInWordsINR(doc.total_paise)}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
