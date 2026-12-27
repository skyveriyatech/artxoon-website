import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDateIN } from "@/lib/format";
import { ShieldCheck, ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface VerifiedCertificate {
  cert_no: string;
  artwork_title: string;
  artist_name: string | null;
  issued_at: string;
  signatory_name: string;
  status: string;
  org_name: string;
}

const SERVER_API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

async function fetchCertificate(
  token: string
): Promise<{ cert: VerifiedCertificate | null; unavailable: boolean }> {
  try {
    const res = await fetch(
      `${SERVER_API_BASE}/p/verify/${encodeURIComponent(token)}`,
      { cache: "no-store" }
    );
    if (res.status === 404) return { cert: null, unavailable: false };
    if (!res.ok) return { cert: null, unavailable: true };
    const payload = (await res.json()) as { data?: VerifiedCertificate };
    return { cert: payload.data ?? null, unavailable: false };
  } catch {
    return { cert: null, unavailable: true };
  }
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { cert, unavailable } = await fetchCertificate(token);

  if (unavailable) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="editorial-panel rounded-2xl max-w-lg w-full p-8 text-center space-y-2">
          <h1 className="font-display text-2xl font-semibold text-[#1D252D]">
            Verification temporarily unavailable
          </h1>
          <p className="text-sm text-[#5A6775]">
            Please try again shortly.
          </p>
        </div>
      </div>
    );
  }

  if (!cert) return notFound();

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

        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#1D252D]">
            {cert.artwork_title}
          </h2>
          {cert.artist_name && (
            <p className="text-sm text-[#5A6775]">{cert.artist_name}</p>
          )}
        </div>

        <div className="editorial-ivory rounded-xl p-4 text-xs space-y-1.5">
          <p>
            <span className="text-[#5A6775]">Issued by:</span>{" "}
            <span className="font-medium text-[#1D252D]">{cert.org_name}</span>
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
