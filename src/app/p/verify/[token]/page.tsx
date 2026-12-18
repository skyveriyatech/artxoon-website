import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { formatDateIN } from "@/lib/format";
import { ShieldCheck, ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const store = getStore();
  const cert = store.certificates.find((c) => c.verify_token === token);
  if (!cert) return notFound();

  const artwork = store.artworks.find((a) => a.id === cert.artwork_id);
  const isValid = cert.status === "valid";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="editorial-panel rounded-2xl max-w-lg w-full p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[rgba(108,122,137,0.18)] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89]">
              ArtXoon · Certificate Verification
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#1D252D] mt-1">
              {cert.cert_no}
            </h1>
          </div>
          {isValid ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#047857]">
              <ShieldCheck className="w-4 h-4" />
              Valid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#B91C1C]">
              <ShieldAlert className="w-4 h-4" />
              Revoked
            </span>
          )}
        </div>

        {artwork && (
          <div className="space-y-4">
            <img
              src={artwork.image_url}
              alt={artwork.title}
              className="w-full h-56 object-cover rounded-xl"
            />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1D252D]">
                {artwork.title}
              </h2>
              <p className="text-sm text-[#5A6775]">
                {artwork.artist_name}, {artwork.year}
              </p>
              <p className="text-xs text-[#5A6775] mt-1">{artwork.medium}</p>
            </div>
          </div>
        )}

        <div className="editorial-ivory rounded-xl p-4 text-xs space-y-1.5">
          <p>
            <span className="text-[#5A6775]">Issued by:</span>{" "}
            <span className="font-medium text-[#1D252D]">{store.org.name}</span>
          </p>
          <p>
            <span className="text-[#5A6775]">Signatory:</span>{" "}
            <span className="font-medium text-[#1D252D]">
              {cert.signatory_name}
            </span>
          </p>
          <p>
            <span className="text-[#5A6775]">Issue Date:</span>{" "}
            <span className="font-medium text-[#1D252D]">
              {formatDateIN(cert.issued_at)}
            </span>
          </p>
        </div>

        <p className="text-[11px] text-[#5A6775] text-center">
          Authenticity is certified by the issuing gallery/studio, not by
          ArtXoon.
        </p>
      </div>
    </div>
  );
}
