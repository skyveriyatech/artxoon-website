"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface EnquiryFormProps {
  token: string;
  artworkId: string;
  artworkTitle: string;
}

export function EnquiryForm({
  token,
  artworkId,
  artworkTitle,
}: EnquiryFormProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState(
    `I would like to enquire about "${artworkTitle}".`
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() && !phone.trim()) {
      setError("Please provide an email address or phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE}/p/s/${encodeURIComponent(token)}/enquire`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            ...(email.trim() ? { email: email.trim() } : {}),
            ...(phone.trim() ? { phone: phone.trim() } : {}),
            message: message.trim(),
            artwork_id: artworkId,
          }),
        }
      );

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(body?.error?.message ?? "Could not send enquiry.");
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send enquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#047857] bg-[#ECFDF5] px-3 py-2 rounded-lg">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Enquiry sent. The gallery will be in touch shortly.</span>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
      >
        Enquire
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-2.5 pt-2">
      <input
        type="text"
        required
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full px-3 py-2 text-xs rounded-lg border border-[rgba(108,122,137,0.28)] bg-white"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-[rgba(108,122,137,0.28)] bg-white"
        />
        <input
          type="tel"
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-[rgba(108,122,137,0.28)] bg-white"
        />
      </div>
      <textarea
        required
        rows={2}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        className="w-full px-3 py-2 text-xs rounded-lg border border-[rgba(108,122,137,0.28)] bg-white resize-none"
      />
      {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Send Enquiry
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-3 py-2 text-xs text-[#5A6775] hover:text-[#1D252D] cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
