"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, AlertCircle } from "lucide-react";
import { authApi, ApiClientError } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";

function CallbackHandler() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setError("Missing sign-in token.");
      return;
    }

    let active = true;
    authApi
      .exchangeCallback(token)
      .then(async () => {
        await refresh();
        if (active) router.replace("/dashboard");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "This sign-in link is invalid or has expired."
        );
      });

    return () => {
      active = false;
    };
  }, [params, refresh, router]);

  return (
    <div className="editorial-panel rounded-2xl p-8 max-w-sm w-full bg-white text-center space-y-4">
      {error ? (
        <>
          <AlertCircle className="w-8 h-8 text-[#E85D4E] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#1D252D]">
            Sign-in failed
          </h1>
          <p className="text-xs text-[#5A6775]">{error}</p>
          <Link
            href="/login"
            className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex"
          >
            Request a new link
          </Link>
        </>
      ) : (
        <>
          <Loader2 className="w-7 h-7 text-[#6C7A89] animate-spin mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#1D252D]">
            Signing you in...
          </h1>
          <p className="text-xs text-[#5A6775]">
            Verifying your secure session with ArtXoon.
          </p>
        </>
      )}
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="min-h-screen architectural-grid bg-[#F8FAFC] flex items-center justify-center p-4">
      <Suspense
        fallback={
          <div className="editorial-panel rounded-2xl p-8 max-w-sm w-full bg-white text-center">
            <Loader2 className="w-7 h-7 text-[#6C7A89] animate-spin mx-auto" />
          </div>
        }
      >
        <CallbackHandler />
      </Suspense>
    </div>
  );
}
