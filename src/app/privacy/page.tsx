import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — ArtXoon",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1D252D] px-5 sm:px-8 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6775] hover:text-[#1D252D]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to ArtXoon
        </Link>

        <div className="editorial-panel rounded-2xl bg-white p-8 sm:p-10 space-y-6">
          <div className="border-b border-[rgba(108,122,137,0.16)] pb-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Legal · DPDP Act 2023 Aligned
            </p>
            <h1 className="font-display text-4xl font-semibold mt-1">
              Privacy Policy
            </h1>
            <p className="text-xs text-[#5A6775] mt-2">
              Effective Date: December 2026
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              1. Data We Collect
            </h2>
            <p>
              ArtXoon collects account details (name, work email), organisation
              and tax profile details, and the records your team uploads to the
              workspace (artworks, certificates, contacts, enquiries, events,
              agreements, and sales documents).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              2. How We Use & Isolate Data
            </h2>
            <p>
              Your workspace data is strictly isolated per organisation using
              PostgreSQL Row-Level Security. Uploaded files are stored privately
              and accessed only via short-lived signed URLs. We do not sell your
              data or send marketing emails to your client contacts.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              3. Your Rights & Contact
            </h2>
            <p>
              Organisation owners may request export or deletion of workspace
              data at any time. For privacy questions, email{" "}
              <a
                href="mailto:howdy@artxoon.com"
                className="underline text-[#1D252D]"
              >
                howdy@artxoon.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
