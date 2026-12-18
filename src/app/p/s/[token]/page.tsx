import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { formatINR } from "@/lib/format";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const store = getStore();
  const link = store.shareLinks.find((s) => s.token === token && !s.revoked_at);
  if (!link) return notFound();

  const works = store.artworks.filter((a) => link.artwork_ids.includes(a.id));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1D252D]">
      <header className="bg-white border-b border-[rgba(108,122,137,0.18)] py-6 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89]">
              {store.org.name} · Private Viewing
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
          {works.map((w) => (
            <div
              key={w.id}
              className="editorial-panel rounded-xl overflow-hidden flex flex-col"
            >
              <img
                src={w.image_url}
                alt={w.title}
                className="w-full h-72 object-cover"
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    {w.title}
                  </h2>
                  <p className="text-sm text-[#5A6775]">
                    {w.artist_name}, {w.year}
                  </p>
                  <p className="text-xs text-[#5A6775] mt-1">{w.medium}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[rgba(108,122,137,0.12)]">
                  <span className="text-sm font-semibold">
                    {link.show_prices
                      ? formatINR(w.price_paise)
                      : "Price on request"}
                  </span>
                  <a
                    href={`mailto:${store.org.email}?subject=Enquiry:%20${encodeURIComponent(
                      w.title
                    )}`}
                    className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium"
                  >
                    Enquire
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
