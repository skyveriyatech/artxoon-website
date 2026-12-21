-- ArtXoon SaaS v1 — PostgreSQL 16 Schema (Section 4 of Technical Specification)
-- Primary keys: UUID v7 (time-ordered)
-- Money: integer paise (BIGINT) with currency code, never floats
-- Soft deletes: deleted_at on all tenant tables (hard delete only on account closure)

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- UUID v7 generator helper (RFC 9562)
CREATE OR REPLACE FUNCTION uuidv7() RETURNS uuid AS $$
DECLARE
  unix_ts_ms bytea;
  uuid_bytes bytea;
BEGIN
  unix_ts_ms := substring(int8send(floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3);
  uuid_bytes := unix_ts_ms || gen_random_bytes(10);
  uuid_bytes := set_byte(uuid_bytes, 6, (get_byte(uuid_bytes, 6) & 15) | 112); -- version 7
  uuid_bytes := set_byte(uuid_bytes, 8, (get_byte(uuid_bytes, 8) & 63) | 128); -- variant 10
  RETURN encode(uuid_bytes, 'hex')::uuid;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- updated_at trigger helper
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Plans & Organisations (Tenants)
-- =============================================================================

CREATE TABLE IF NOT EXISTS plans (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  code              text UNIQUE NOT NULL,
  name              text NOT NULL,
  target            text,
  price_paise_min   bigint,
  price_paise_max   bigint,
  trial_days        integer NOT NULL DEFAULT 0,
  max_users         integer,
  max_artworks      integer,
  max_storage_bytes bigint,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organisations (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  name              text NOT NULL,
  type              text NOT NULL CHECK (type IN ('gallery', 'studio', 'artist', 'consultant')),
  logo_file_id      uuid,
  gstin             text,
  state_code        text,
  tax_registered    boolean NOT NULL DEFAULT false,
  fy_start_month    smallint NOT NULL DEFAULT 4 CHECK (fy_start_month BETWEEN 1 AND 12),
  plan_id           uuid REFERENCES plans(id),
  settings          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  deleted_at        timestamptz
);

CREATE TABLE IF NOT EXISTS users (
  id                    uuid PRIMARY KEY DEFAULT uuidv7(),
  email                 text UNIQUE NOT NULL,
  name                  text NOT NULL,
  phone                 text,
  totp_secret_encrypted text,
  last_login_at         timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  created_by            uuid,
  deleted_at            timestamptz
);

CREATE TABLE IF NOT EXISTS sessions (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    text UNIQUE NOT NULL,
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  ip            text,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS magic_links (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  email       text NOT NULL,
  token_hash  text UNIQUE NOT NULL,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id                     uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id                 uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id                uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role                   text NOT NULL CHECK (role IN ('owner', 'admin', 'staff', 'viewer', 'operator')),
  operator_can_issue     boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  created_by             uuid,
  deleted_at             timestamptz,
  UNIQUE (org_id, user_id)
);

-- =============================================================================
-- Contacts & Consents (Directory Hub)
-- =============================================================================

CREATE TABLE IF NOT EXISTS contacts (
  id                    uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id                uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  kind                  text NOT NULL CHECK (kind IN ('person', 'organisation')),
  display_name          text NOT NULL,
  first_name            text,
  last_name             text,
  emails                jsonb NOT NULL DEFAULT '[]'::jsonb,
  phones                jsonb NOT NULL DEFAULT '[]'::jsonb,
  occupation            text,
  parent_org_contact_id uuid REFERENCES contacts(id),
  website               text,
  socials               jsonb NOT NULL DEFAULT '{}'::jsonb,
  city                  text,
  country               text DEFAULT 'India',
  bio                   text,
  tags                  text[] NOT NULL DEFAULT '{}',
  source                text,
  custom                jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  created_by            uuid,
  deleted_at            timestamptz
);
CREATE INDEX IF NOT EXISTS idx_contacts_org ON contacts(org_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_display_name_trgm ON contacts USING gin (display_name gin_trgm_ops);

CREATE TABLE IF NOT EXISTS contact_consents (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  contact_id  uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  channel     text NOT NULL CHECK (channel IN ('email', 'phone', 'whatsapp')),
  granted     boolean NOT NULL,
  method      text,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

-- =============================================================================
-- Files, Locations, Artworks, Images & Documents Vault
-- =============================================================================

CREATE TABLE IF NOT EXISTS files (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id       uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  storage_key  text NOT NULL,
  file_name    text NOT NULL,
  mime         text NOT NULL,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0 AND size_bytes <= 52428800),
  sha256       text,
  uploaded_by  uuid,
  scan_status  text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'infected', 'failed')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  deleted_at   timestamptz
);

CREATE TABLE IF NOT EXISTS locations (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name        text NOT NULL,
  address     text,
  kind        text NOT NULL DEFAULT 'gallery' CHECK (kind IN ('studio', 'gallery', 'storage', 'lender', 'other')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS artworks (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id            uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  inventory_no      text NOT NULL,
  title             text NOT NULL,
  artist_contact_id uuid REFERENCES contacts(id),
  year              text,
  medium            text,
  height            numeric(10, 2),
  width             numeric(10, 2),
  depth             numeric(10, 2),
  unit              text NOT NULL DEFAULT 'cm' CHECK (unit IN ('cm', 'in')),
  edition_type      text NOT NULL DEFAULT 'unique' CHECK (edition_type IN ('unique', 'edition')),
  edition_no        integer,
  edition_size      integer,
  signature         text,
  description       text,
  price_paise       bigint,
  currency          text NOT NULL DEFAULT 'INR',
  cost_paise        bigint,
  status            text NOT NULL DEFAULT 'Available' CHECK (
    status IN ('Available', 'Reserved', 'On consignment in', 'On consignment out', 'On loan', 'Sold', 'Not for sale', 'Archived')
  ),
  location_id       uuid REFERENCES locations(id),
  tags              text[] NOT NULL DEFAULT '{}',
  custom            jsonb NOT NULL DEFAULT '{}'::jsonb,
  completeness_pct  smallint NOT NULL DEFAULT 0 CHECK (completeness_pct BETWEEN 0 AND 100),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  deleted_at        timestamptz,
  UNIQUE (org_id, inventory_no)
);
CREATE INDEX IF NOT EXISTS idx_artworks_org_status ON artworks(org_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_artworks_title_trgm ON artworks USING gin (title gin_trgm_ops);

CREATE TABLE IF NOT EXISTS artwork_status_events (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  artwork_id  uuid NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  from_status text,
  to_status   text NOT NULL,
  note        text,
  at          timestamptz NOT NULL DEFAULT now(),
  by          uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS artwork_moves (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id           uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  artwork_id       uuid NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  from_location_id uuid REFERENCES locations(id),
  to_location_id   uuid REFERENCES locations(id),
  note             text,
  at               timestamptz NOT NULL DEFAULT now(),
  by               uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  deleted_at       timestamptz
);

CREATE TABLE IF NOT EXISTS artwork_images (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  artwork_id  uuid NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  file_id     uuid NOT NULL REFERENCES files(id),
  thumb_key   text,
  web_key     text,
  position    integer NOT NULL DEFAULT 0,
  is_primary  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS documents (
  id              uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id          uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  entity_type     text NOT NULL CHECK (entity_type IN ('artwork', 'agreement', 'contact')),
  entity_id       uuid NOT NULL,
  doc_type        text NOT NULL CHECK (
    doc_type IN ('purchase_invoice', 'agreement', 'condition_report', 'exhibition_record', 'insurance', 'valuation', 'other')
  ),
  title           text NOT NULL,
  current_version integer NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  deleted_at      timestamptz
);

CREATE TABLE IF NOT EXISTS document_versions (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version     integer NOT NULL,
  file_id     uuid NOT NULL REFERENCES files(id),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz,
  UNIQUE (document_id, version)
);

-- =============================================================================
-- Provenance & Certificates of Authenticity (COA)
-- =============================================================================

CREATE TABLE IF NOT EXISTS provenance_entries (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id            uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  artwork_id        uuid NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  event_type        text NOT NULL CHECK (event_type IN ('created', 'sold', 'gifted', 'exhibited', 'loaned', 'restored')),
  holder_contact_id uuid REFERENCES contacts(id),
  date_from         date,
  date_to           date,
  date_precision    text NOT NULL DEFAULT 'year' CHECK (date_precision IN ('day', 'month', 'year', 'circa')),
  description       text,
  supersedes_id     uuid REFERENCES provenance_entries(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  deleted_at        timestamptz
);

CREATE TABLE IF NOT EXISTS templates (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid REFERENCES organisations(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('coa', 'invoice', 'guest_list')),
  name        text NOT NULL,
  html        text NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS certificates (
  id             uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id         uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  artwork_id     uuid NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  cert_no        text NOT NULL,
  template_id    uuid REFERENCES templates(id),
  issued_at      timestamptz NOT NULL DEFAULT now(),
  signatory_name text NOT NULL,
  pdf_file_id    uuid REFERENCES files(id),
  verify_token   text UNIQUE NOT NULL,
  status         text NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
  revoked_reason text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  deleted_at     timestamptz,
  UNIQUE (org_id, cert_no)
);

-- =============================================================================
-- Consignments & Agreements
-- =============================================================================

CREATE TABLE IF NOT EXISTS agreements (
  id                      uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id                  uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  type                    text NOT NULL CHECK (type IN ('representation', 'consignment_in', 'consignment_out', 'loan', 'sale')),
  counterparty_contact_id uuid NOT NULL REFERENCES contacts(id),
  start_date              date NOT NULL,
  end_date                date,
  commission_pct          numeric(5, 2),
  terms                   text,
  signed_file_id          uuid REFERENCES files(id),
  status                  text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Active', 'Extended', 'Returned', 'Sold', 'Expired')),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  created_by              uuid,
  deleted_at              timestamptz
);

CREATE TABLE IF NOT EXISTS agreement_items (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id             uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  agreement_id       uuid NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  artwork_id         uuid NOT NULL REFERENCES artworks(id),
  agreed_price_paise bigint,
  artist_share_pct   numeric(5, 2),
  consignment_status text NOT NULL DEFAULT 'Pending' CHECK (consignment_status IN ('Pending', 'Active', 'Extended', 'Returned', 'Sold', 'Expired')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  deleted_at         timestamptz
);

-- =============================================================================
-- Share Links (Private Viewing Rooms)
-- =============================================================================

CREATE TABLE IF NOT EXISTS share_links (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  token         text UNIQUE NOT NULL,
  title         text NOT NULL,
  message       text,
  show_prices   boolean NOT NULL DEFAULT false,
  expires_at    timestamptz,
  passcode_hash text,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  deleted_at    timestamptz
);

CREATE TABLE IF NOT EXISTS share_link_items (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  share_link_id uuid NOT NULL REFERENCES share_links(id) ON DELETE CASCADE,
  artwork_id    uuid NOT NULL REFERENCES artworks(id),
  position      integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (share_link_id, artwork_id)
);

CREATE TABLE IF NOT EXISTS share_link_views (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  share_link_id uuid NOT NULL REFERENCES share_links(id) ON DELETE CASCADE,
  artwork_id    uuid REFERENCES artworks(id),
  ip_hash       text,
  user_agent    text,
  at            timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- Enquiries & Notes
-- =============================================================================

CREATE TABLE IF NOT EXISTS enquiries (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id            uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  contact_id        uuid NOT NULL REFERENCES contacts(id),
  source            text NOT NULL CHECK (source IN ('share_link', 'walk_in', 'whatsapp', 'email', 'fair', 'referral')),
  stage             text NOT NULL DEFAULT 'New' CHECK (stage IN ('New', 'Contacted', 'Viewing', 'Offer', 'Won', 'Lost')),
  value_paise       bigint,
  owner_user_id     uuid REFERENCES users(id),
  next_follow_up_at timestamptz,
  lost_reason       text,
  share_link_id     uuid REFERENCES share_links(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  deleted_at        timestamptz
);

CREATE TABLE IF NOT EXISTS enquiry_artworks (
  org_id     uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  enquiry_id uuid NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  artwork_id uuid NOT NULL REFERENCES artworks(id),
  PRIMARY KEY (enquiry_id, artwork_id)
);

CREATE TABLE IF NOT EXISTS notes (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('contact', 'artwork', 'enquiry')),
  entity_id   uuid NOT NULL,
  body        text NOT NULL,
  author_id   uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

-- =============================================================================
-- Events & Guest Lists
-- =============================================================================

CREATE TABLE IF NOT EXISTS events (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name        text NOT NULL,
  type        text NOT NULL CHECK (type IN ('opening', 'viewing', 'fair', 'talk', 'other')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz,
  venue       text,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS event_artworks (
  org_id     uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id   uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  artwork_id uuid NOT NULL REFERENCES artworks(id),
  PRIMARY KEY (event_id, artwork_id)
);

CREATE TABLE IF NOT EXISTS event_guests (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id      uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact_id    uuid NOT NULL REFERENCES contacts(id),
  status        text NOT NULL DEFAULT 'Invited' CHECK (status IN ('Invited', 'Confirmed', 'Declined', 'Attended', 'No-show')),
  plus_ones     integer NOT NULL DEFAULT 0 CHECK (plus_ones >= 0),
  checked_in_at timestamptz,
  note          text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  deleted_at    timestamptz,
  UNIQUE (event_id, contact_id)
);

-- =============================================================================
-- Sales, GST Invoices, Payments & Numbering
-- =============================================================================

CREATE TABLE IF NOT EXISTS tax_rates (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid REFERENCES organisations(id) ON DELETE CASCADE,
  hsn_sac     text NOT NULL,
  rate_bp     integer NOT NULL CHECK (rate_bp >= 0 AND rate_bp <= 10000),
  valid_from  date NOT NULL,
  valid_to    date,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS number_sequences (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  doc_type    text NOT NULL CHECK (doc_type IN ('quotation', 'proforma', 'tax_invoice', 'credit_note', 'coa', 'artwork')),
  fy          text NOT NULL,
  next_value  integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, doc_type, fy)
);

CREATE TABLE IF NOT EXISTS sales_documents (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id             uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  doc_type           text NOT NULL CHECK (doc_type IN ('quotation', 'proforma', 'tax_invoice', 'credit_note')),
  number             text,
  fy                 text NOT NULL,
  buyer_contact_id   uuid NOT NULL REFERENCES contacts(id),
  buyer_gstin        text,
  place_of_supply    text,
  issue_date         date,
  due_date           date,
  subtotal_paise     bigint NOT NULL DEFAULT 0,
  tax_paise          bigint NOT NULL DEFAULT 0,
  total_paise        bigint NOT NULL DEFAULT 0,
  status             text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Issued', 'Unpaid', 'Part-paid', 'Paid', 'Cancelled')),
  locked_at          timestamptz,
  pdf_file_id        uuid REFERENCES files(id),
  converted_from_id  uuid REFERENCES sales_documents(id),
  credits_invoice_id uuid REFERENCES sales_documents(id),
  enquiry_id         uuid REFERENCES enquiries(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  deleted_at         timestamptz,
  UNIQUE (org_id, doc_type, fy, number)
);

CREATE TABLE IF NOT EXISTS sales_lines (
  id             uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id         uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  document_id    uuid NOT NULL REFERENCES sales_documents(id) ON DELETE CASCADE,
  artwork_id     uuid REFERENCES artworks(id),
  description    text NOT NULL,
  hsn_sac        text,
  qty            numeric(10, 2) NOT NULL DEFAULT 1,
  rate_paise     bigint NOT NULL,
  discount_paise bigint NOT NULL DEFAULT 0,
  tax_rate_bp    integer NOT NULL DEFAULT 0,
  cgst_paise     bigint NOT NULL DEFAULT 0,
  sgst_paise     bigint NOT NULL DEFAULT 0,
  igst_paise     bigint NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  deleted_at     timestamptz
);

CREATE TABLE IF NOT EXISTS payments (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id       uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  document_id  uuid NOT NULL REFERENCES sales_documents(id) ON DELETE CASCADE,
  paid_on      date NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  mode         text NOT NULL CHECK (mode IN ('bank_transfer', 'upi', 'cheque', 'card', 'cash')),
  reference    text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  deleted_at   timestamptz
);

-- =============================================================================
-- Custom Fields, Reminders, Audit Log, Imports, Subscriptions & Idempotency
-- =============================================================================

CREATE TABLE IF NOT EXISTS custom_field_defs (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  entity      text NOT NULL CHECK (entity IN ('artwork', 'contact')),
  key         text NOT NULL,
  label       text NOT NULL,
  type        text NOT NULL CHECK (type IN ('text', 'number', 'date', 'dropdown')),
  options     jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz,
  UNIQUE (org_id, entity, key)
);

CREATE TABLE IF NOT EXISTS reminders (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id           uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  entity_type      text NOT NULL,
  entity_id        uuid NOT NULL,
  due_at           timestamptz NOT NULL,
  kind             text NOT NULL,
  done_at          timestamptz,
  assignee_user_id uuid REFERENCES users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  deleted_at       timestamptz
);

-- Append-only audit log (never editable)
CREATE TABLE IF NOT EXISTS activity_log (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id        uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES users(id),
  actor_kind    text NOT NULL CHECK (actor_kind IN ('user', 'operator', 'system')),
  entity_type   text NOT NULL,
  entity_id     uuid,
  action        text NOT NULL,
  diff          jsonb NOT NULL DEFAULT '{}'::jsonb,
  at            timestamptz NOT NULL DEFAULT now(),
  ip            text
);
CREATE INDEX IF NOT EXISTS idx_activity_log_org_at ON activity_log(org_id, at DESC);

CREATE TABLE IF NOT EXISTS imports (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('artworks', 'contacts')),
  file_id     uuid REFERENCES files(id),
  mapping     jsonb NOT NULL DEFAULT '{}'::jsonb,
  status      text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'mapped', 'dry_run_ok', 'running', 'completed', 'failed')),
  rows_total  integer NOT NULL DEFAULT 0,
  rows_ok     integer NOT NULL DEFAULT 0,
  errors      jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  deleted_at  timestamptz
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id                       uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id                   uuid UNIQUE NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  plan_id                  uuid REFERENCES plans(id),
  razorpay_subscription_id text UNIQUE,
  included_by_service      boolean NOT NULL DEFAULT false,
  status                   text NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'halted', 'cancelled', 'read_only')),
  current_period_end       timestamptz,
  grace_period_ends_at     timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  created_by               uuid,
  deleted_at               timestamptz
);

-- 24-hour idempotency key store (Section 5.1)
CREATE TABLE IF NOT EXISTS idempotency_keys (
  org_id          uuid NOT NULL,
  idempotency_key text NOT NULL,
  method          text NOT NULL,
  path            text NOT NULL,
  status_code     integer NOT NULL,
  response_body   jsonb NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  PRIMARY KEY (org_id, idempotency_key)
);
