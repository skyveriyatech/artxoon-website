"use client";

/**
 * Typed client for the ArtXoon backend (/api/v1).
 * Automatically sends httpOnly session cookies, X-Org-Id header,
 * and Idempotency-Key on write requests per Section 5.1 of the spec.
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "/api/v1";

export const ACTIVE_ORG_STORAGE_KEY = "artxoon_active_org_id";

export function getActiveOrgId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_ORG_STORAGE_KEY);
}

export function setActiveOrgId(orgId: string | null): void {
  if (typeof window === "undefined") return;
  if (orgId) {
    window.localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId);
  } else {
    window.localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY);
  }
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { orgId?: string | null } = {}
): Promise<T> {
  const { orgId, headers: rawHeaders, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();
  const headers = new Headers(rawHeaders);

  if (!headers.has("Content-Type") && rest.body) {
    headers.set("Content-Type", "application/json");
  }

  const resolvedOrgId = orgId !== undefined ? orgId : getActiveOrgId();
  if (resolvedOrgId) {
    headers.set("X-Org-Id", resolvedOrgId);
  }

  if (["POST", "PATCH", "DELETE"].includes(method) && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", generateIdempotencyKey());
  }

  const res = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
    ...rest,
    method,
    headers,
    credentials: "include",
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const err = payload?.error;
    throw new ApiClientError(
      res.status,
      err?.code ?? "REQUEST_FAILED",
      err?.message ?? `Request failed (${res.status})`,
      err?.fields
    );
  }

  return payload as T;
}

export interface SessionMembership {
  org_id: string;
  org_name: string;
  role: "owner" | "admin" | "staff" | "viewer" | "operator";
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export const authApi = {
  requestMagicLink: (email: string) =>
    apiFetch<{ data: { sent: boolean; dev_callback_url?: string } }>(
      "/auth/magic-link",
      {
        method: "POST",
        body: JSON.stringify({ email }),
        orgId: null,
      }
    ),

  exchangeCallback: (token: string) =>
    apiFetch<{ data: { user: SessionUser } }>(
      `/auth/callback?token=${encodeURIComponent(token)}`,
      { method: "GET", orgId: null }
    ),

  logout: () =>
    apiFetch<{ data: { logged_out: boolean } }>("/auth/logout", {
      method: "POST",
      orgId: null,
    }),

  me: (orgId?: string | null) =>
    apiFetch<{
      data: {
        user: SessionUser;
        active_org_id: string;
        active_role: SessionMembership["role"];
        memberships: SessionMembership[];
      };
    }>("/me", { orgId }),
};

export const backendApi = {
  dashboard: () =>
    apiFetch<{
      data: {
        artworks: { total: number; avg_completeness: number };
        enquiries: { open_count: number; pipeline_paise: string | number };
        invoices: { unpaid_count: number; due_paise: string | number };
        expiring_agreements: Array<{
          id: string;
          type: string;
          end_date: string;
          status: string;
        }>;
        recent_activity: Array<{
          id: string;
          actor_kind: string;
          entity_type: string;
          action: string;
          at: string;
        }>;
      };
    }>("/dashboard"),

  listArtworks: (params?: { q?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status) qs.set("status", params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<{ data: Array<Record<string, unknown>> }>(`/artworks${suffix}`);
  },

  createArtwork: (body: {
    title: string;
    year?: string;
    medium?: string;
    price_paise?: number;
    unit?: "cm" | "in";
    edition_type?: "unique" | "edition";
  }) =>
    apiFetch<{ data: Record<string, unknown> }>("/artworks", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listAgreements: () =>
    apiFetch<{ data: Array<Record<string, unknown>> }>("/agreements"),

  listContacts: (q?: string) => {
    const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
    return apiFetch<{ data: Array<Record<string, unknown>> }>(`/contacts${suffix}`);
  },

  listEnquiries: (stage?: string) => {
    const suffix = stage ? `?stage=${encodeURIComponent(stage)}` : "";
    return apiFetch<{ data: Array<Record<string, unknown>> }>(`/enquiries${suffix}`);
  },

  listEvents: () =>
    apiFetch<{ data: Array<Record<string, unknown>> }>("/events"),

  listEventGuests: (eventId: string) =>
    apiFetch<{ data: Array<Record<string, unknown>> }>(`/events/${eventId}/guests`),

  checkInGuest: (eventId: string, guestId: string) =>
    apiFetch<{ data: Record<string, unknown> }>(
      `/events/${eventId}/guests/${guestId}/check-in`,
      { method: "POST" }
    ),

  listSalesDocuments: () =>
    apiFetch<{ data: Array<Record<string, unknown>> }>("/sales-documents"),

  listShareLinks: () =>
    apiFetch<{ data: Array<Record<string, unknown>> }>("/share-links"),

  getOrg: () =>
    apiFetch<{ data: Record<string, unknown> }>("/org"),

  listOrgMembers: () =>
    apiFetch<{ data: Array<Record<string, unknown>> }>("/org/members"),

  getBilling: () =>
    apiFetch<{
      data: {
        subscription: Record<string, unknown> | null;
        plans: Array<Record<string, unknown>>;
      };
    }>("/billing"),
};
