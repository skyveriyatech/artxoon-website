"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";

export function HomeHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-[rgba(108,122,137,0.14)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="font-display text-2xl font-semibold tracking-tight text-[#1D252D]"
        >
          ArtXoon
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-xs font-medium text-[#5A6775]"
        >
          <a href="#services" className="hover:text-[#1D252D] transition-colors">
            Services
          </a>
          <a href="#how" className="hover:text-[#1D252D] transition-colors">
            How we work
          </a>
          <a href="#contact" className="hover:text-[#1D252D] transition-colors">
            Contact
          </a>
          <Link
            href="/dashboard"
            className="hover:text-[#1D252D] transition-colors"
          >
            Dashboard
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/login"
            className="btn-elegant-outline px-3 py-1.5 rounded-lg text-xs font-medium hidden sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="btn-elegant-dark px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
          >
            <span>Open Dashboard</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-md border border-[rgba(108,122,137,0.2)] text-[#1D252D]"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[rgba(108,122,137,0.14)] bg-white px-5 py-4 space-y-1 text-sm font-medium text-[#5A6775]"
        >
          <a
            href="#services"
            onClick={() => setOpen(false)}
            className="block py-2 hover:text-[#1D252D]"
          >
            Services
          </a>
          <a
            href="#how"
            onClick={() => setOpen(false)}
            className="block py-2 hover:text-[#1D252D]"
          >
            How we work
          </a>
          <a
            href="#contact"
            onClick={() => setOpen(false)}
            className="block py-2 hover:text-[#1D252D]"
          >
            Contact
          </a>
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="block py-2 hover:text-[#1D252D]"
          >
            Dashboard
          </Link>
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block py-2 text-[#1D252D] font-semibold"
          >
            Sign in
          </Link>
        </nav>
      )}
    </header>
  );
}
