import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service — ArtXoon",
};

export default function TermsPage() {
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
              Legal · Terms of Use
            </p>
            <h1 className="font-display text-4xl font-semibold mt-1">
              Terms of Service
            </h1>
            <p className="text-xs text-[#5A6775] mt-2">
              Effective Date: December 2026
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              1. Workspace Responsibility
            </h2>
            <p>
              You are responsible for the accuracy of records, tax details,
              agreements, and files uploaded by your organisation. Certificates
              of Authenticity issued through ArtXoon are certified by the
              issuing gallery or studio, not by ArtXoon.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              2. Acceptable Use
            </h2>
            <p>
              You may not upload unlawful content, attempt to bypass workspace
              isolation, or misuse public share and verification links.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#5A6775]">
            <h2 className="font-display text-xl font-semibold text-[#1D252D]">
              3. Contact
            </h2>
            <p>
              Questions about these terms can be sent to{" "}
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
