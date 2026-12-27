"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { backendApi } from "@/lib/api";
import { Role } from "@/lib/types";
import { ShieldCheck, Building2, Users, CreditCard } from "lucide-react";

interface OrgSummary {
  name: string;
  gstin: string;
  state_code: string;
  tax_registered: boolean;
  fy_start_month: number;
}

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  two_fa_enabled: boolean;
}

export default function SettingsPage() {
  const { user, activeOrgId } = useAuth();
  const [org, setOrg] = useState<OrgSummary | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [planName, setPlanName] = useState<string>("—");
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setOrg(null);
      setMembers([]);
      setPlanName("—");
      setIsLive(false);
      return;
    }

    Promise.all([
      backendApi.getOrg(),
      backendApi.listOrgMembers(),
      backendApi.getBilling().catch(() => ({ data: { subscription: null, plans: [] } })),
    ])
      .then(([orgRes, memRes, billRes]) => {
        const o = orgRes.data;
        setOrg({
          name: String(o.name ?? ""),
          gstin: o.gstin ? String(o.gstin) : "Not set",
          state_code: o.state_code ? String(o.state_code) : "—",
          tax_registered: Boolean(o.tax_registered),
          fy_start_month: Number(o.fy_start_month ?? 4),
        });
        setMembers(
          (memRes.data ?? []).map((m) => ({
            id: String(m.id),
            name: String(m.name ?? ""),
            email: String(m.email ?? ""),
            role: String(m.role ?? "viewer") as Role,
            two_fa_enabled: false,
          }))
        );
        if (billRes.data.subscription?.plan_name) {
          setPlanName(String(billRes.data.subscription.plan_name));
        }
        setIsLive(true);
      })
      .catch(() => {
        setIsLive(false);
      });
  }, [user, activeOrgId]);

  return (
    <AppShell orgName={org?.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Organisation & Compliance {isLive ? "· Live" : ""}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Settings & Tax Profile
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="editorial-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#1D252D]">
              <Building2 className="w-5 h-5" />
              <h2 className="font-display text-xl font-semibold">
                Organisation & GST Profile
              </h2>
            </div>
            {org ? (
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[#5A6775]">Name</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">{org.name}</p>
                </div>
                <div>
                  <span className="text-[#5A6775]">GSTIN</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">{org.gstin}</p>
                </div>
                <div>
                  <span className="text-[#5A6775]">State Code</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">{org.state_code}</p>
                </div>
                <div>
                  <span className="text-[#5A6775]">Tax Registered</span>
                  <p className="font-medium text-[#1D252D] mt-0.5">
                    {org.tax_registered ? "Yes" : "No"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#5A6775]">
                {user ? "Loading organisation settings..." : "Sign in to view settings."}
              </p>
            )}
          </div>

          <div className="editorial-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#1D252D]">
              <CreditCard className="w-5 h-5" />
              <h2 className="font-display text-xl font-semibold">
                Subscription & Plan
              </h2>
            </div>
            <div className="editorial-ivory rounded-lg p-4 text-xs space-y-1">
              <p className="font-semibold text-[#1D252D] uppercase tracking-wider">
                {planName === "—" ? "No active plan" : `${planName} Plan`}
              </p>
              <p className="text-[#5A6775]">
                Private vault storage connected to Cloudflare R2.
              </p>
              <p className="text-[#10B981] font-medium pt-1 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Billing integration pending
              </p>
            </div>
          </div>
        </div>

        <div className="editorial-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#1D252D]">
            <Users className="w-5 h-5" />
            <h2 className="font-display text-xl font-semibold">
              Team Members & Roles
            </h2>
          </div>
          {members.length === 0 ? (
            <p className="text-xs text-[#5A6775]">
              {user ? "No team members found." : "Sign in to view team members."}
            </p>
          ) : (
            <div className="divide-y divide-[rgba(108,122,137,0.12)] text-sm">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-[#1D252D]">{m.name}</p>
                    <p className="text-xs text-[#5A6775]">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#5A6775]">
                      {m.two_fa_enabled ? "2FA On" : "2FA Off"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F1F5F9] text-[#1D252D] capitalize">
                      {m.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
