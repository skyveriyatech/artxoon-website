"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
import { getStore } from "@/lib/store";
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
  orgName = "Tarq & Kala Contemporary",
}: {
  children: React.ReactNode;
  orgName?: string;
}) {
  const pathname = usePathname();
  const { user, memberships, activeOrgId, activeRole, switchOrg, logout, isLiveBackend } =
    useAuth();
  const [role, setRole] = useState<Role>("owner");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeMembership = memberships.find((m) => m.org_id === activeOrgId);
  const displayedOrgName = activeMembership?.org_name ?? orgName;
  const displayedRole: Role = activeRole ?? role;

  const store = getStore();
  const q = searchQuery.trim().toLowerCase();
  const searchResults = q
    ? [
        ...store.artworks
          .filter(
            (a) =>
              a.title.toLowerCase().includes(q) ||
              a.artist_name.toLowerCase().includes(q) ||
              a.inventory_no.toLowerCase().includes(q)
          )
          .map((a) => ({
            label: a.title,
            sub: `${a.inventory_no} · ${a.artist_name}`,
            type: "Artwork",
            href: "/artworks",
          })),
        ...store.contacts
          .filter((c) => c.display_name.toLowerCase().includes(q))
          .map((c) => ({
            label: c.display_name,
            sub: c.occupation ?? c.kind,
            type: "Contact",
            href: "/contacts",
          })),
        ...store.salesDocuments
          .filter(
            (d) =>
              d.number.toLowerCase().includes(q) ||
              d.buyer_name.toLowerCase().includes(q)
          )
          .map((d) => ({
            label: d.number,
            sub: d.buyer_name,
            type: "Invoice",
            href: "/sales",
          })),
      ].slice(0, 6)
    : [];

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
              <span>{isLiveBackend ? "Live API · RLS Active" : "Demo Preview · RLS Ready"}</span>
            </div>
            <p className="text-[11px] text-[#5A6775] mt-1">
              Active Role:{" "}
              {activeRole ? (
                <span className="font-semibold text-[#1D252D] capitalize">
                  {activeRole}
                </span>
              ) : (
                <select
                  value={displayedRole}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="bg-transparent font-semibold text-[#1D252D] underline cursor-pointer"
                  aria-label="Switch active role"
                >
                  <option value="owner">Owner</option>
                  <option value="admin">Admin</option>
                  <option value="staff">Staff</option>
                  <option value="viewer">Viewer</option>
                  <option value="operator">Operator</option>
                </select>
              )}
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
            href="mailto:support@artxoon.in?subject=Support%20Request%20-%20Tarq%20%26%20Kala"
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
                placeholder="Global search: artworks, contacts, enquiries, invoices..."
                className="editorial-input w-full pl-9 pr-3 py-1.5 rounded-lg text-sm"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[rgba(108,122,137,0.22)] rounded-xl shadow-xl z-50 divide-y divide-[rgba(108,122,137,0.1)] overflow-hidden">
                  {searchResults.map((res, idx) => (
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
                  ))}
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
