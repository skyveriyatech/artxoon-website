"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Frame,
  FileSignature,
  Users,
  MessageSquare,
  CalendarDays,
  ReceiptIndianRupee,
  Share2,
  Settings,
  Search,
  HelpCircle,
  ShieldCheck,
  Menu,
  X,
  LogIn,
  LogOut,
} from "lucide-react";
import { Role } from "@/lib/types";
import { backendApi } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/artworks", label: "Artworks & Vault", icon: Frame },
  { href: "/consignments", label: "Consignments", icon: FileSignature },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/events", label: "Events & Guests", icon: CalendarDays },
  { href: "/sales", label: "Sales & GST", icon: ReceiptIndianRupee },
  { href: "/share-links", label: "Share Links", icon: Share2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  orgName = "ArtXoon Workspace",
}: {
  children: React.ReactNode;
  orgName?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    loading: authLoading,
    user,
    memberships,
    activeOrgId,
    activeRole,
    switchOrg,
    logout,
    isLiveBackend,
  } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ label: string; sub: string; type: string; href: string }>
  >([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const activeMembership = memberships.find((m) => m.org_id === activeOrgId);
  const displayedOrgName = activeMembership?.org_name ?? orgName;

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || !user || !activeOrgId) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(() => {
      Promise.all([
        backendApi.listArtworks({ q }).catch(() => ({ data: [] })),
        backendApi.listContacts(q).catch(() => ({ data: [] })),
      ])
        .then(([artRes, conRes]) => {
          const items: Array<{ label: string; sub: string; type: string; href: string }> = [
            ...(artRes.data ?? []).slice(0, 3).map((a) => ({
              label: String(a.title ?? "Untitled"),
              sub: [a.inventory_no, a.artist_name].filter(Boolean).join(" · ") || "Artwork",
              type: "Artwork",
              href: "/artworks",
            })),
            ...(conRes.data ?? []).slice(0, 3).map((c) => ({
              label: String(c.display_name ?? "Contact"),
              sub: String(c.occupation ?? c.kind ?? ""),
              type: "Contact",
              href: "/contacts",
            })),
          ];
          setSearchResults(items.slice(0, 6));
        })
        .finally(() => setSearching(false));
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, user, activeOrgId]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <p className="text-xs text-[#5A6775]">
          {authLoading ? "Loading workspace..." : "Redirecting to sign in..."}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[rgba(108,122,137,0.18)] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-6 py-5 border-b border-[rgba(108,122,137,0.15)] flex items-center justify-between">
          <div>
            <Link href="/" className="font-display text-2xl font-semibold tracking-tight text-[#1D252D]">
              ArtXoon
            </Link>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#6C7A89] mt-0.5 truncate max-w-[170px]">
              {displayedOrgName}
            </p>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#5A6775]"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#1D252D] text-white"
                    : "text-[#5A6775] hover:bg-[#F1F5F9] hover:text-[#1D252D]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[rgba(108,122,137,0.15)] space-y-3">
          {memberships.length > 1 && (
            <select
              value={activeOrgId ?? ""}
              onChange={(e) => switchOrg(e.target.value)}
              className="editorial-input w-full px-2.5 py-1.5 rounded-lg text-xs"
              aria-label="Switch organisation"
            >
              {memberships.map((m) => (
                <option key={m.org_id} value={m.org_id}>
                  {m.org_name}
                </option>
              ))}
            </select>
          )}
          <div className="editorial-ivory rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1D252D]">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <span>{isLiveBackend ? "Live API · RLS Active" : "Not signed in"}</span>
            </div>
            <p className="text-[11px] text-[#5A6775] mt-1">
              Active Role:{" "}
              <span className="font-semibold text-[#1D252D] capitalize">
                {(activeRole as Role | null) ?? "—"}
              </span>
            </p>
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => logout()}
              className="w-full flex items-center justify-between text-xs text-[#5A6775] hover:text-[#1D252D] px-2 py-1"
            >
              <span className="truncate max-w-[160px]">{user.email}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0" />
            </button>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 text-xs font-medium text-[#1D252D] hover:text-[#6C7A89] px-2 py-1"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to workspace</span>
            </Link>
          )}
          <a
            href="mailto:howdy@artxoon.com?subject=Support%20Request"
            className="flex items-center gap-2 text-xs text-[#5A6775] hover:text-[#1D252D] px-2 py-1"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Help & Concierge Support</span>
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[rgba(108,122,137,0.15)] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-[rgba(108,122,137,0.2)] text-[#1D252D]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6C7A89] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults.length > 0) {
                    const target = searchResults[0].href;
                    setSearchQuery("");
                    router.push(target);
                  } else if (e.key === "Escape") {
                    setSearchQuery("");
                  }
                }}
                placeholder="Global search: artworks, contacts..."
                className="editorial-input w-full pl-9 pr-3 py-1.5 rounded-lg text-sm"
              />
              {searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[rgba(108,122,137,0.22)] rounded-xl shadow-xl z-50 divide-y divide-[rgba(108,122,137,0.1)] overflow-hidden">
                  {!user || !activeOrgId ? (
                    <div className="px-4 py-3 text-xs text-[#5A6775]">
                      Sign in to search artworks and contacts.
                    </div>
                  ) : searching ? (
                    <div className="px-4 py-3 text-xs text-[#5A6775]">
                      Searching...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#5A6775]">
                      No results found for &ldquo;{searchQuery.trim()}&rdquo;.
                    </div>
                  ) : (
                    searchResults.map((res, idx) => (
                      <Link
                        key={idx}
                        href={res.href}
                        onClick={() => setSearchQuery("")}
                        className="flex items-center justify-between px-4 py-2.5 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#1D252D]">
                            {res.label}
                          </p>
                          <p className="text-[11px] text-[#5A6775]">{res.sub}</p>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#6C7A89] font-medium">
                          {res.type}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#5A6775]">
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#1D252D] font-medium">
              FY 2026–27 · INR (₹)
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
