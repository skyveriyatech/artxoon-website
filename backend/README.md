# ArtXoon SaaS v1 — Backend

Modular TypeScript backend built per the **ArtXoon SaaS — Technical Specification for Developers**.

## Structure

```text
backend/
├── db/
│   ├── migrations/
│   │   ├── 001_schema.sql   # PostgreSQL 16 schema (UUID v7, integer paise, soft delete)
│   │   └── 002_rls.sql      # Row-Level Security policies + SECURITY DEFINER public funcs
│   └── seed.sql             # Plans, global HSN/SAC GST rates, HTML templates
├── src/
│   ├── config/env.ts        # Zod-validated environment configuration
│   ├── db/                  # pg pool with withTenant() RLS helper, migrate & seed scripts
│   ├── lib/                 # money, tax, completeness, permissions, storage (S3), csv, email
│   ├── middleware/          # auth (cookie + X-Org-Id), rateLimit, idempotency, audit log
│   ├── schemas/             # Shared Zod validation schemas
│   ├── routes/              # /api/v1 modular routers + /api/v1/openapi.json
│   ├── templates/           # COA, GST invoice, A4 guest-list HTML templates
│   ├── worker/              # pg-boss job worker (PDFs, thumbnails, imports, digests, export)
│   └── server.ts            # Express 5 entrypoint
├── tests/core.test.ts       # Vitest unit tests
├── docker-compose.yml       # Local PostgreSQL 16 + MinIO (S3-compatible)
└── .env.example
```

## Local Setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev          # API on http://localhost:4000/api/v1
npm run dev:worker   # pg-boss background worker
```

## Scripts

- `npm run typecheck` — TypeScript check
- `npm run build` — Compile to `dist/`
- `npm test` — Run Vitest unit tests
