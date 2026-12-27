import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatINR } from "@/lib/format";
import { EnquiryForm } from "./EnquiryForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface PublicShareArtwork {
  id: string;
  title: string;
  artist_name: string | null;
  year: string | null;
  medium: string | null;
  height: number | null;
  width: number | null;
  depth: number | null;
  unit: string | null;
  edition_type: string | null;
  edition_no: number | null;
  edition_size: number | null;
  price_paise: number | null;
  currency: string | null;
}

interface PublicSharePayload {
  org_name: string;
  title: string;
  message: string | null;
  show_prices: boolean;
  artworks: PublicShareArtwork[];
}

const SERVER_API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

async function fetchShareLink(
  token: string
): Promise<{ data: PublicSharePayload | null; unavailable: boolean }> {
  try {
    const res = await fetch(
      `${SERVER_API_BASE}/p/s/${encodeURIComponent(token)}`,
      { cache: "no-store" }
    );
    if (res.status === 404) return { data: null, unavailable: false };
    if (!res.ok) return { data: null, unavailable: true };
    const payload = (await res.json()) as { data?: PublicSharePayload };
    return { data: payload.data ?? null, unavailable: false };
  } catch {
    return { data: null, unavailable: true };
  }
}

export default async function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { data: link, unavailable } = await fetchShareLink(token);

  if (unavailable) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="editorial-panel rounded-2xl max-w-lg w-full p-8 text-center space-y-2">
          <h1 className="font-display text-2xl font-semibold text-[#1D252D]">
            Private viewing temporarily unavailable
          </h1>
          <p className="text-sm text-[#5A6775]">
            Please try again shortly.
          </p>
        </div>
      </div>
    );
  }

  if (!link) return notFound();

  const works = link.artworks ?? [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1D252D]">
      <header className="bg-white border-b border-[rgba(108,122,137,0.18)] py-6 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89]">
              {link.org_name} · Private Viewing
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
              {link.title}
            </h1>
          </div>
          <span className="text-xs text-[#5A6775]">
            {works.length} Selected Works
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {link.message && (
          <div className="editorial-panel rounded-xl p-5 text-sm text-[#5A6775]">
            {link.message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {works.map((w) => {
            const dims = [w.height, w.width, w.depth]
              .filter((n) => n !== null && n !== undefined)
              .join(" × ");
            return (
              <div
                key={w.id}
                className="editorial-panel rounded-xl overflow-hidden flex flex-col"
              >
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">
                      {w.title}
                    </h2>
                    <p className="text-sm text-[#5A6775]">
                      {[w.artist_name, w.year].filter(Boolean).join(", ")}
                    </p>
                    {w.medium && (
                      <p className="text-xs text-[#5A6775] mt-1">{w.medium}</p>
                    )}
                    {dims && (
                      <p className="text-xs text-[#5A6775] mt-0.5">
                        {dims} {w.unit ?? "cm"}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-3 pt-3 border-t border-[rgba(108,122,137,0.12)]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold">
                        {link.show_prices && w.price_paise !== null
                          ? formatINR(w.price_paise)
                          : "Price on request"}
                      </span>
                    </div>
                    <EnquiryForm
                      token={token}
                      artworkId={w.id}
                      artworkTitle={w.title}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
