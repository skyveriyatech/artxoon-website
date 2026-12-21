import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Megaphone,
  PackageCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const SERVICES = [
  {
    num: "01",
    name: "Safeguard",
    short: "Documentation, IP and legal support.",
    detail:
      "Provenance vaults, certificates of authenticity, consignment agreements, and structured records ready when a buyer asks for the paperwork.",
    icon: ShieldCheck,
    span: "lg:col-span-3",
    tone: "bg-[#1D252D] text-white border-[#1D252D]",
    muted: "text-[#CBD5E1]",
    numClass: "text-[#94A3B8]",
  },
  {
    num: "02",
    name: "Showcase",
    short: "Portfolio, presentation and representation.",
    detail:
      "Curated private viewing rooms, share links with enquiry tracking, and exhibition-ready presentations for collectors and institutions.",
    icon: Sparkles,
    span: "lg:col-span-3",
    tone: "bg-white text-[#1D252D] border-[rgba(108,122,137,0.18)]",
    muted: "text-[#5A6775]",
    numClass: "text-[#6C7A89]",
  },
  {
    num: "03",
    name: "Amplify",
    short: "Marketing and PR.",
    detail:
      "Thoughtful visibility, collector outreach, and guest-list coordination so every preview, opening, and launch reaches the right audience.",
    icon: Megaphone,
    span: "lg:col-span-2",
    tone: "bg-[#F7F9FB] text-[#1D252D] border-[rgba(108,122,137,0.16)]",
    muted: "text-[#5A6775]",
    numClass: "text-[#6C7A89]",
  },
  {
    num: "04",
    name: "Advance",
    short: "Strategy and growth.",
    detail:
      "Enquiry pipelines, pricing discipline, GST-ready invoicing, and accountant exports built around Indian creative practices.",
    icon: Compass,
    span: "lg:col-span-2",
    tone: "bg-[#6C7A89] text-white border-[#6C7A89]",
    muted: "text-white/80",
    numClass: "text-white/70",
  },
  {
    num: "05",
    name: "Transit",
    short: "Art logistics and customs.",
    detail:
      "Coordinated handling, condition reporting, location tracking, and movement history from studio to gallery, storage, and collector.",
    icon: PackageCheck,
    span: "lg:col-span-2",
    tone: "bg-white text-[#1D252D] border-[rgba(108,122,137,0.18)]",
    muted: "text-[#5A6775]",
    numClass: "text-[#6C7A89]",
  },
];

const HOW_WE_WORK = [
  {
    num: "01",
    title: "Selectively.",
    body: "We take on a curated number of clients at a time, so each receives real attention.",
  },
  {
    num: "02",
    title: "Rigorously.",
    body: "We prepare every agreement, record and certificate with care, so buyers, galleries and institutions trust your work from the first conversation.",
  },
  {
    num: "03",
    title: "In step with you.",
    body: "Whether you are just starting out or taking your work abroad, we step in where you need us.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#1D252D]">
      {/* Header */}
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
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="architectural-grid border-b border-[rgba(108,122,137,0.14)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6C7A89]" />
                Built for creators
              </p>

              <h1 className="font-display text-5xl sm:text-6xl lg:text-[68px] leading-[1.03] font-semibold tracking-tight text-[#1D252D]">
                You create.
                <br />
                We look after{" "}
                <em className="font-medium italic text-[#6C7A89]">the rest.</em>
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-[#5A6775] max-w-xl">
                ArtXoon looks after the business of creative practice: legal
                assistance and documentation, presentation, marketing and PR,
                growth strategy and art logistics.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/dashboard"
                  className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <span>Open Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="#services"
                  className="btn-elegant-outline px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <span>View services</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="editorial-panel rounded-2xl p-8 sm:p-10 bg-white space-y-6">
                <div className="flex items-center justify-between border-b border-[rgba(108,122,137,0.14)] pb-4">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89]">
                    ArtXoon SaaS · v1
                  </span>
                  <span className="text-[11px] font-medium text-[#10B981]">
                    Live Workspace
                  </span>
                </div>
                <p className="font-display text-3xl leading-snug font-semibold text-[#1D252D]">
                  One private vault for artworks, certificates, contacts, and
                  GST invoices.
                </p>
                <p className="text-xs leading-relaxed text-[#5A6775]">
                  Designed for independent galleries, artist studios, and art
                  consultants across India. Every record ready in under a
                  minute.
                </p>
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[rgba(108,122,137,0.14)] text-xs">
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#1D252D]">
                      6
                    </p>
                    <p className="text-[11px] text-[#5A6775]">Core modules</p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#1D252D]">
                      COA
                    </p>
                    <p className="text-[11px] text-[#5A6775]">QR verified</p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#1D252D]">
                      GST
                    </p>
                    <p className="text-[11px] text-[#5A6775]">FY ready</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Five Pillars Strip */}
        <div className="bg-[#1D252D] text-white border-b border-[#1D252D]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-[11px] uppercase tracking-[0.24em] text-[#CBD5E1]">
            <span>Safeguard</span>
            <span className="text-[#6C7A89]">·</span>
            <span>Showcase</span>
            <span className="text-[#6C7A89]">·</span>
            <span>Amplify</span>
            <span className="text-[#6C7A89]">·</span>
            <span>Advance</span>
            <span className="text-[#6C7A89]">·</span>
            <span>Transit</span>
          </div>
        </div>

        {/* Services Bento */}
        <section id="services" className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89] font-medium">
                Services
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1D252D] mt-2 leading-tight">
                Five connected services that look after the business behind your
                art.
              </h2>
            </div>
            <Link
              href="/dashboard"
              className="text-xs font-medium text-[#1D252D] hover:text-[#6C7A89] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Explore in dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <Link
                  key={service.num}
                  href="/dashboard"
                  className={`${service.span} ${service.tone} border rounded-2xl p-7 flex flex-col justify-between min-h-[220px] transition-transform duration-200 hover:-translate-y-0.5`}
                >
                  <div className="flex items-start justify-between">
                    <span className={`text-xs font-medium tracking-widest ${service.numClass}`}>
                      {service.num}
                    </span>
                    <Icon className="w-5 h-5 opacity-85" />
                  </div>
                  <div className="mt-8 space-y-2">
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                      {service.name}
                    </h3>
                    <p className={`text-xs font-medium ${service.muted}`}>
                      {service.short}
                    </p>
                    <p className={`text-xs leading-relaxed ${service.muted}`}>
                      {service.detail}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* How We Work */}
        <section
          id="how"
          className="bg-[#F7F9FB] border-y border-[rgba(108,122,137,0.14)]"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#6C7A89] font-medium mb-10">
              How we work
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {HOW_WE_WORK.map((step) => (
                <div key={step.num} className="space-y-3">
                  <span className="text-xs font-medium tracking-widest text-[#6C7A89]">
                    {step.num}
                  </span>
                  <h3 className="font-display text-3xl font-semibold text-[#1D252D]">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#5A6775]">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing */}
        <section id="contact" className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6">
              <h2 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.05] text-[#1D252D]">
                Five services,
                <br />
                <em className="italic font-medium text-[#6C7A89]">one team.</em>
              </h2>
            </div>
            <div className="lg:col-span-6 space-y-4 text-sm leading-relaxed text-[#5A6775]">
              <p className="text-base font-medium text-[#1D252D]">
                You don&apos;t piece together separate providers. You trust one
                team with the business, so you can focus on the work.
              </p>
              <p>
                We believe support should arrive at the right time, in the right
                measure. Whether you are just beginning or already established,
                we meet you where you are and help you become more organised,
                more visible and ready for growth.
              </p>
              <p>
                Creativity deserves a strong foundation. When the business is in
                safe hands, art has room to grow, travel and last.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-3">
                <Link
                  href="/dashboard"
                  className="btn-elegant-dark px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="mailto:howdy@artxoon.com"
                  className="btn-elegant-outline px-4 py-2 rounded-lg text-xs font-medium"
                >
                  howdy@artxoon.com
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#1D252D] text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14">
          <div className="flex flex-col md:flex-row justify-between gap-10 pb-10 border-b border-white/10">
            <div className="space-y-2">
              <p className="font-display text-3xl font-semibold">ArtXoon</p>
              <p className="text-sm text-[#CBD5E1]">
                You create.{" "}
                <em className="italic text-white">We look after the rest.</em>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-10 text-xs">
              <div className="space-y-2.5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
                  Explore
                </p>
                <ul className="space-y-2 text-[#CBD5E1]">
                  <li>
                    <Link href="/" className="hover:text-white">
                      Home
                    </Link>
                  </li>
                  <li>
                    <a href="#services" className="hover:text-white">
                      Services
                    </a>
                  </li>
                  <li>
                    <a href="#how" className="hover:text-white">
                      How we work
                    </a>
                  </li>
                  <li>
                    <Link href="/dashboard" className="hover:text-white">
                      Dashboard
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
                  Contact
                </p>
                <ul className="space-y-2 text-[#CBD5E1]">
                  <li>
                    <a
                      href="mailto:howdy@artxoon.com"
                      className="hover:text-white"
                    >
                      howdy@artxoon.com
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://wa.me/917400032221"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white"
                    >
                      +91 74000 32221
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://wa.me/919512216644"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white"
                    >
                      +91 95122 16644
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-6 flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>© 2026 ArtXoon</span>
            <Link href="/dashboard" className="hover:text-white">
              ArtXoon SaaS Workspace →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
