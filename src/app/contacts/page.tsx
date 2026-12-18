import { AppShell } from "@/components/AppShell";
import { getStore } from "@/lib/store";
import { Mail, Phone, MapPin, CheckCircle2, XCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default function ContactsPage() {
  const store = getStore();

  return (
    <AppShell orgName={store.org.name}>
      <div className="space-y-6">
        <div className="border-b border-[rgba(108,122,137,0.18)] pb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
            Module 3 · Private Directory (DPDP 2023 Ready)
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1D252D] mt-1">
            Contacts Directory
          </h1>
        </div>

        <div className="editorial-panel rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[rgba(108,122,137,0.18)] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#5A6775]">
                  <th className="py-3.5 px-5 font-medium">Name & Role</th>
                  <th className="py-3.5 px-5 font-medium">Contact</th>
                  <th className="py-3.5 px-5 font-medium">Location</th>
                  <th className="py-3.5 px-5 font-medium">Tags</th>
                  <th className="py-3.5 px-5 font-medium">Marketing Consent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(108,122,137,0.12)]">
                {store.contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-4 px-5">
                      <p className="font-medium text-[#1D252D]">
                        {c.display_name}
                      </p>
                      <p className="text-xs text-[#5A6775]">
                        {c.occupation} ·{" "}
                        <span className="capitalize">{c.kind}</span>
                      </p>
                    </td>
                    <td className="py-4 px-5 text-xs text-[#5A6775] space-y-1">
                      {c.emails[0] && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" />
                          <span>{c.emails[0]}</span>
                        </div>
                      )}
                      {c.phones[0] && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5" />
                          <span>{c.phones[0]}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 text-xs text-[#5A6775]">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {c.city}, {c.country}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap gap-1.5">
                        {c.tags.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-full text-[11px] bg-[#F1F5F9] text-[#1D252D]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-xs">
                      {c.marketing_consent.granted ? (
                        <span className="inline-flex items-center gap-1 text-[#047857] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Granted ({c.marketing_consent.method})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#5A6775]">
                          <XCircle className="w-3.5 h-3.5" />
                          No consent
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
