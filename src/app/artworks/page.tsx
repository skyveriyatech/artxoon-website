"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { Artwork, ArtworkStatus } from "@/lib/types";
import { formatINR } from "@/lib/format";
import {
  Download,
  FileCheck2,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

const STATUSES: ArtworkStatus[] = [
  "Available",
  "Reserved",
  "On consignment in",
  "On consignment out",
  "On loan",
  "Sold",
  "Not for sale",
  "Archived",
];

export default function ArtworksPage() {
  const { user, activeOrgId } = useAuth();
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<Artwork | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMedium, setNewMedium] = useState("");
  const [newYear, setNewYear] = useState("");
  const [newPrice, setNewPrice] = useState("");

  async function loadArtworks() {
    if (!user || !activeOrgId) {
      setArtworks([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await backendApi.listArtworks({
        q: q || undefined,
        status: statusFilter || undefined,
      });
      setArtworks((res.data ?? []) as unknown as Artwork[]);
    } catch (err) {
      setArtworks([]);
      setError(err instanceof Error ? err.message : "Could not load artworks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadArtworks();
  }, [q, statusFilter, user, activeOrgId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSaveError(null);
    if (!user || !activeOrgId) {
      setSaveError("Please sign in to save artworks.");
      return;
    }
    const trimmedPrice = newPrice.trim();
    let pricePaise: number | undefined;
    if (trimmedPrice !== "") {
      const parsed = Number(trimmedPrice);
      if (Number.isNaN(parsed) || parsed < 0) {
        setSaveError("Price must be 0 or greater.");
        return;
      }
      pricePaise = Math.round(parsed * 100);
    }
    try {
      await backendApi.createArtwork({
        title: newTitle.trim(),
        ...(newYear.trim() ? { year: newYear.trim() } : {}),
        ...(newMedium.trim() ? { medium: newMedium.trim() } : {}),
        ...(pricePaise !== undefined ? { price_paise: pricePaise } : {}),
        unit: "cm",
        edition_type: "unique",
      });
      setNewTitle("");
      setNewYear("");
      setNewMedium("");
      setNewPrice("");
      setShowAdd(false);
      loadArtworks();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save artwork.");
    }
  }

  function exportCSV() {
    const headers = [
      "Inventory No",
      "Title",
      "Artist",
      "Year",
      "Medium",
      "Status",
      "Price (INR)",
      "Location",
      "Completeness %",
    ];
    const rows = artworks.map((a) => [
      a.inventory_no,
      `"${a.title.replace(/"/g, '""')}"`,
      `"${a.artist_name}"`,
      a.year,
      `"${a.medium}"`,
      a.status,
      Math.round(a.price_paise / 100),
      `"${a.location_name}"`,
      a.completeness_pct,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "artxoon-artworks.csv";
    a.click();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(108,122,137,0.18)] pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Module 1 · Core Inventory
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
              Artwork Records & Provenance Vault
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={exportCSV}
              disabled={artworks.length === 0}
              className="btn-elegant-outline px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              CSV Export
            </button>
            <button
              onClick={() => {
                setSaveError(null);
                setShowAdd(true);
              }}
              disabled={!user || !activeOrgId}
              className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Add Artwork
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6C7A89] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by title, artist, or inventory number..."
              className="editorial-input w-full pl-9 pr-3 py-2 rounded-lg text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="editorial-input px-3 py-2 rounded-lg text-sm"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Artwork Grid */}
        {error ? (
          <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#B91C1C]">
            {error}
          </div>
        ) : loading ? (
          <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
            Loading artworks...
          </div>
        ) : !user || !activeOrgId ? (
          <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
            Sign in to view and manage artwork records.{" "}
            <Link href="/login" className="underline text-[#1D252D] font-medium">
              Sign in
            </Link>
          </div>
        ) : artworks.length === 0 ? (
          <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
            No artworks found.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {artworks.map((art) => (
            <div
              key={art.id}
              onClick={() => setSelected(art)}
              className="editorial-panel rounded-xl overflow-hidden cursor-pointer hover:border-[#1D252D] transition-colors flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#F1F5F9] relative overflow-hidden">
                <img
                  src={art.image_url}
                  alt={art.title}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/95 text-[#1D252D]">
                  {art.status}
                </span>
                <span className="absolute top-3 right-3 px-2 py-1 rounded-full text-[11px] font-medium bg-[#1D252D]/90 text-white">
                  {art.completeness_pct}% complete
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#6C7A89]">
                    {art.inventory_no} · {art.year}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#1D252D] mt-1">
                    {art.title}
                  </h3>
                  <p className="text-xs text-[#5A6775] mt-0.5">
                    {art.artist_name} · {art.medium}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[rgba(108,122,137,0.12)] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1D252D]">
                    {formatINR(art.price_paise)}
                  </span>
                  <span className="text-[11px] text-[#5A6775]">
                    {art.location_name}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* Add Artwork Modal */}
        {showAdd && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleCreate}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#1D252D]">
                  New Artwork Record
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="text-[#5A6775]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A6775] mb-1">
                  Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="editorial-input w-full px-3 py-2 rounded-lg text-sm"
                  placeholder="e.g. Dusk at Malabar Hill"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5A6775] mb-1">
                    Year
                  </label>
                  <input
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    placeholder="e.g. 2026"
                    className="editorial-input w-full px-3 py-2 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A6775] mb-1">
                    Price (INR ₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="e.g. 500000"
                    className="editorial-input w-full px-3 py-2 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A6775] mb-1">
                  Medium
                </label>
                <input
                  value={newMedium}
                  onChange={(e) => setNewMedium(e.target.value)}
                  placeholder="e.g. Oil on canvas"
                  className="editorial-input w-full px-3 py-2 rounded-lg text-sm"
                />
              </div>
              {saveError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                  {saveError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="btn-elegant-outline px-4 py-2 rounded-lg text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium"
                >
                  Save Artwork
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Artwork Detail & Provenance Drawer */}
        {selected && (
          <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
            <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-6 space-y-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6C7A89]">
                    {selected.inventory_no}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#1D252D]">
                    {selected.title}
                  </h2>
                  <p className="text-sm text-[#5A6775]">
                    {selected.artist_name}, {selected.year}
                  </p>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="p-1 text-[#5A6775] hover:text-[#1D252D]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <img
                src={selected.image_url}
                alt={selected.title}
                className="w-full h-56 object-cover rounded-xl"
              />

              <div className="grid grid-cols-2 gap-4 editorial-ivory p-4 rounded-xl text-xs">
                <div>
                  <span className="text-[#5A6775]">Medium</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">
                    {selected.medium}
                  </p>
                </div>
                <div>
                  <span className="text-[#5A6775]">Price</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">
                    {formatINR(selected.price_paise)}
                  </p>
                </div>
                <div>
                  <span className="text-[#5A6775]">Location</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">
                    {selected.location_name}
                  </p>
                </div>
                <div>
                  <span className="text-[#5A6775]">Status</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">
                    {selected.status}
                  </p>
                </div>
              </div>

              {/* Provenance Timeline */}
              <div>
                <h3 className="font-display text-lg font-semibold text-[#1D252D] mb-2">
                  Provenance Timeline
                </h3>
                {selected.provenance.length === 0 ? (
                  <p className="text-xs text-[#5A6775]">
                    No provenance entries recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selected.provenance.map((p) => (
                      <div
                        key={p.id}
                        className="border-l-2 border-[#1D252D] pl-3 py-1"
                      >
                        <p className="text-xs font-semibold text-[#1D252D] capitalize">
                          {p.event_type} · {p.holder_name}
                        </p>
                        <p className="text-xs text-[#5A6775]">
                          {p.date_from} — {p.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* COA Verification Link */}
              <div className="editorial-panel rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                  <div>
                    <p className="text-xs font-semibold text-[#1D252D]">
                      Certificate of Authenticity (COA)
                    </p>
                    <p className="text-[11px] text-[#5A6775]">
                      Issuer certifies authenticity; public QR verification.
                    </p>
                  </div>
                </div>
                <Link
                  href="/p/verify/vrf_9f8a7b6c5d4e3f2a1b0c9d8e"
                  target="_blank"
                  className="btn-elegant-outline px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Verify Page
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
