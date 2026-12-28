# ArtXoon SaaS

Multi-tenant web application for Indian galleries, artist studios, and art consultants to manage artwork records, certificates of authenticity (COAs), consignments, contacts, enquiries, guest lists, and GST-ready invoices from a single private workspace.

> **You create. We look after the rest.**

## Repository Structure

```text
artxoon-website/
├── src/                    # Next.js 16 (App Router) frontend + demo preview API
│   ├── app/
│   │   ├── page.tsx        # Marketing homepage (Safeguard, Showcase, Amplify, Advance, Transit)
│   │   ├── login/          # Passwordless magic-link sign in
│   │   ├── auth/callback/  # Magic-link token exchange
│   │   ├── dashboard/      # Gallery operations overview
│   │   ├── artworks/       # Artwork records, provenance timeline & COA link
│   │   ├── consignments/   # Agreements & artist settlement share
│   │   ├── contacts/       # Private directory (DPDP Act 2023 consent tracking)
│   │   ├── enquiries/      # 6-stage enquiry pipeline board
│   │   ├── events/         # Events, guest lists, tap check-in & A4 print view
│   │   ├── sales/          # Quotations, proforma, GST tax invoices & CSV export
│   │   ├── share-links/    # Private viewing room links
│   │   ├── settings/       # Org profile, GSTIN, team roles & subscription plan
│   │   └── p/              # Public noindex routes (share links & COA verification)
│   ├── components/         # AppShell & AuthProvider
│   └── lib/                # API client, Indian formatting helpers & demo store
├── backend/                # Standalone TypeScript API, PostgreSQL RLS schema & worker
│   ├── db/
│   │   ├── migrations/     # 001_schema.sql (UUID v7, paise) & 002_rls.sql
│   │   └── seed.sql        # Plans, global HSN/SAC GST rates & templates
│   ├── src/
│   │   ├── config/         # Zod-validated env config
│   │   ├── db/             # pg pool with withTenant() RLS helper, migrate & seed
│   │   ├── lib/            # money, tax, completeness, permissions, S3 storage, csv, email
│   │   ├── middleware/     # session + X-Org-Id auth, rate limit, idempotency, audit log
│   │   ├── routes/         # /api/v1 modular routers + /api/v1/openapi.json
│   │   ├── schemas/        # Shared Zod validation schemas
│   │   ├── templates/      # COA, GST invoice & A4 guest-list HTML templates
│   │   ├── worker/         # pg-boss background job worker
│   │   └── server.ts       # Express 5 entrypoint
│   ├── tests/              # Vitest unit tests
│   └── docker-compose.yml  # Local PostgreSQL 16 + MinIO
├── .env.example            # Frontend env template
└── backend/.env.example    # Backend env template
```

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Lucide Icons
- **Backend:** Express 5, TypeScript, Zod, PostgreSQL 16 with `FORCE ROW LEVEL SECURITY`
- **Storage & Jobs:** S3-compatible private bucket (AWS S3 / Cloudflare R2 / MinIO), `pg-boss`
- **Auth & Billing:** Passwordless magic-link sessions (`httpOnly` cookies + `X-Org-Id`), Razorpay Subscriptions webhook handler
- **Testing:** Vitest

## Modules

1. **Artwork Records & Provenance Vault** — Inventory numbering, status tracking, locations, versioned documents, provenance history, record completeness score, and QR-verifiable COAs (issuer certifies authenticity, not ArtXoon).
2. **Consignments & Agreements** — Representation/consignment terms, commission splits, expiry tracking, and artist settlement calculations.
3. **Contacts Directory & Enquiries** — Private directory hub with `pg_trgm` duplicate detection & merge, DPDP 2023 consent log, and 6-stage enquiry board.
4. **Events & Guest Lists** — Event management, quick tap check-in, and printable A4 guest lists.
5. **Sales & GST Invoicing** — Quotations, proforma invoices, locked gapless FY tax invoices (`AX/2026-27/0001`), credit notes, CGST/SGST vs. IGST calculation, Indian numbering words (Lakh/Crore), and accountant CSV export.
6. **Private Share Links** — Unguessable `noindex` viewing rooms with optional price visibility, expiry, view tracking, and enquiry capture.

## Local Development

### 1. Backend (`http://localhost:4000/api/v1`)

```bash
cd backend
cp .env.example .env
npm install

# Start PostgreSQL 16 + MinIO (or use a local PostgreSQL instance)
docker compose up -d

# Apply schema, RLS policies & seed data
npm run db:migrate
npm run db:seed

# Run API server (and optionally the worker)
npm run dev
npm run dev:worker
```

Run backend checks:
```bash
npm run typecheck
npm run build
npm test
```

### 2. Frontend (`http://localhost:3000`)

```bash
cp .env.example .env.local
npm install
npm run dev
```

When signed in at `/login` against a running backend, all dashboard modules automatically run in **Live** mode. Without an active backend session, the UI falls back to **Demo Preview** mode.

## Environment Variables

### Frontend (`.env.local`)
| Variable | Example | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` | Base URL for the ArtXoon backend API |

### Backend (`backend/.env`)
| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 16 connection string (Mumbai region in production) |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated |
| `APP_BASE_URL` | Public frontend URL used in magic-link callbacks |
| `SESSION_SECRET` | Random 32+ byte secret |
| `S3_ENDPOINT` / `S3_REGION` / `S3_BUCKET` | Private S3-compatible bucket config (`ap-south-1` in prod) |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Bucket credentials |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` | Transactional staff email via Google Gmail SMTP (logs dry-run if unset) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Subscription billing & verified webhooks |

## Production Notes

- Keep PostgreSQL, S3 storage, and backups in **India (`ap-south-1` / Mumbai)**.
- Never commit `.env`, `.env.local`, or `backend/.env` files.
- Before issuing live tax invoices or COAs, complete CA review (GST slabs, HSN/SAC codes, Tally export layout, IRN threshold) and legal review (COA wording, DPDP 2023 consent & DPA).

## License

Private repository — Skyveriya Tech / ArtXoon.
