"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { authApi, ApiClientError } from "@/lib/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.requestMagicLink(email.trim());
      setSent(true);
      if (res.data.dev_callback_url) {
        try {
          const parsed = new URL(res.data.dev_callback_url);
          const token = parsed.searchParams.get("token");
          if (token) setDevLink(`/auth/callback?token=${encodeURIComponent(token)}`);
        } catch {
          setDevLink(res.data.dev_callback_url);
        }
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(
          "Could not reach the ArtXoon backend API. Ensure backend is running and NEXT_PUBLIC_API_URL is set."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen architectural-grid bg-[#F8FAFC] flex flex-col justify-between p-5 sm:p-8">
      <div className="max-w-5xl w-full mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6775] hover:text-[#1D252D]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to ArtXoon
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-10">
        <div className="editorial-panel rounded-2xl p-8 sm:p-10 bg-white space-y-6">
          <div className="space-y-1.5">
            <Link href="/" className="font-display text-3xl font-semibold text-[#1D252D]">
              ArtXoon
            </Link>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
              Workspace Sign In
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#1D252D] pt-2">
              Sign in with a magic link
            </h1>
            <p className="text-xs leading-relaxed text-[#5A6775]">
              No passwords to manage. We&apos;ll send a single-use sign-in link valid for 15 minutes.
            </p>
          </div>

          {sent ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
                <div className="text-xs text-[#065F46] space-y-1">
                  <p className="font-semibold">Check your inbox</p>
                  <p>
                    A sign-in link has been sent to <strong>{email}</strong>.
                  </p>
                </div>
              </div>

              {devLink && (
                <div className="editorial-ivory rounded-xl p-4 space-y-2 text-xs">
                  <p className="text-[11px] uppercase tracking-wider text-[#6C7A89] font-medium">
                    Development Shortcut
                  </p>
                  <Link
                    href={devLink}
                    className="btn-elegant-dark w-full px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Complete Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setDevLink(null);
                }}
                className="text-xs text-[#5A6775] hover:text-[#1D252D] underline"
              >
                Use a different email address
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-[#1D252D] mb-1.5"
                >
                  Work email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6C7A89] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gallery.in"
                    className="editorial-input w-full pl-9 pr-3 py-2 rounded-lg text-sm"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-elegant-dark w-full px-4 py-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <span>{submitting ? "Sending link..." : "Send magic link"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[rgba(108,122,137,0.14)] flex items-center justify-between text-[11px] text-[#5A6775]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              Mumbai Region · RLS
            </span>
            <Link href="/dashboard" className="hover:text-[#1D252D] underline">
              Continue in demo preview
            </Link>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#6C7A89]">
        © 2026 ArtXoon · You create. We look after the rest.
      </p>
    </div>
  );
}
