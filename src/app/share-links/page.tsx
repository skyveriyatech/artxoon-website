"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { getStore } from "@/lib/store";
import { ShareLink } from "@/lib/types";
import { formatDateIN } from "@/lib/format";
import { ExternalLink, Eye, Share2 } from "lucide-react";

export default function ShareLinksPage() {
  const { user, activeOrgId } = useAuth();
  const store = getStore();
  const [links, setLinks] = useState<ShareLink[]>(store.shareLinks);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setLinks(store.shareLinks);
      setIsLive(false);
      return;
    }

    backendApi
      .listShareLinks()
      .then((res) => {
        const mapped: ShareLink[] = (res.data ?? []).map((row) => ({
          id: String(row.id),
          org_id: String(row.org_id ?? activeOrgId),
          token: String(row.token ?? ""),
          title: String(row.title ?? ""),
          message: row.message ? String(row.message) : undefined,
          show_prices: Boolean(row.show_prices),
          expires_at: row.expires_at ? String(row.expires_at) : undefined,
          passcode_protected: false,
          revoked_at: row.revoked_at ? String(row.revoked_at) : undefined,
          artwork_ids: [],
          views_count: Number(row.views_count ?? 0),
          created_at: String(row.created_at ?? ""),
        }));
        setLinks(mapped);
        setIsLive(true);
      })
      .catch(() => {
        setLinks(store.shareLinks);
        setIsLive(false);
      });
  }, [user, activeOrgId]);

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Module 6 · Private Viewing Rooms {isLive ? "· Live" : "· Demo"}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Private Share Links
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {links.length === 0 ? (
            <div className="editorial-panel rounded-xl p-8 text-center text-xs text-[#5A6775]">
              No share links created yet.
            </div>
          ) : (
            links.map((sl) => (
              <div
                key={sl.id}
                className="editorial-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-[#F1F5F9] text-[#1D252D]">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#1D252D]">
                      {sl.title}
                    </h2>
                    <p className="text-xs text-[#5A6775] mt-0.5">
                      {sl.artwork_ids.length > 0
                        ? `${sl.artwork_ids.length} artworks · `
                        : ""}
                      {sl.show_prices ? "Prices visible" : "Prices hidden"} ·
                      Expires{" "}
                      {sl.expires_at ? formatDateIN(sl.expires_at) : "Never"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#5A6775]">
                    <Eye className="w-4 h-4" />
                    {sl.views_count} views
                  </span>
                  <Link
                    href={`/p/s/${sl.token}`}
                    target="_blank"
                    className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    Open Public Link
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
