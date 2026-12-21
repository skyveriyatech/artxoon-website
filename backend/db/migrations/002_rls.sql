-- ArtXoon SaaS v1 — Row-Level Security Policies (Section 4.3 & Section 6.1)
-- Every tenant table enforces: org_id = current_setting('app.org_id', true)::uuid

DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'memberships',
    'contacts',
    'contact_consents',
    'files',
    'locations',
    'artworks',
    'artwork_status_events',
    'artwork_moves',
    'artwork_images',
    'documents',
    'document_versions',
    'provenance_entries',
    'certificates',
    'agreements',
    'agreement_items',
    'share_links',
    'share_link_items',
    'share_link_views',
    'enquiries',
    'enquiry_artworks',
    'notes',
    'events',
    'event_artworks',
    'event_guests',
    'number_sequences',
    'sales_documents',
    'sales_lines',
    'payments',
    'custom_field_defs',
    'reminders',
    'activity_log',
    'imports',
    'subscriptions'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (org_id = current_setting(''app.org_id'', true)::uuid) WITH CHECK (org_id = current_setting(''app.org_id'', true)::uuid)',
      tbl
    );
  END LOOP;
END $$;

-- Organisations: tenant can only see/update its own org row
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_self_isolation ON organisations;
CREATE POLICY org_self_isolation ON organisations
  USING (id = current_setting('app.org_id', true)::uuid)
  WITH CHECK (id = current_setting('app.org_id', true)::uuid);

-- Templates & Tax Rates: global defaults (org_id IS NULL) + org overrides
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS templates_isolation ON templates;
CREATE POLICY templates_isolation ON templates
  USING (org_id IS NULL OR org_id = current_setting('app.org_id', true)::uuid)
  WITH CHECK (org_id = current_setting('app.org_id', true)::uuid);

ALTER TABLE tax_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tax_rates_isolation ON tax_rates;
CREATE POLICY tax_rates_isolation ON tax_rates
  USING (org_id IS NULL OR org_id = current_setting('app.org_id', true)::uuid)
  WITH CHECK (org_id = current_setting('app.org_id', true)::uuid);

-- =============================================================================
-- Public SECURITY DEFINER functions (Section 4.3)
-- Only expose the exact columns allowed for public share links & COA verification
-- =============================================================================

CREATE OR REPLACE FUNCTION public_verify_certificate(p_verify_token text)
RETURNS TABLE (
  cert_no        text,
  artwork_title  text,
  artist_name    text,
  issued_at      timestamptz,
  signatory_name text,
  status         text,
  org_name       text
)
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.cert_no,
    a.title AS artwork_title,
    ct.display_name AS artist_name,
    c.issued_at,
    c.signatory_name,
    c.status,
    o.name AS org_name
  FROM certificates c
  JOIN artworks a ON a.id = c.artwork_id
  LEFT JOIN contacts ct ON ct.id = a.artist_contact_id
  JOIN organisations o ON o.id = c.org_id
  WHERE c.verify_token = p_verify_token
    AND c.deleted_at IS NULL
  LIMIT 1;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public_get_share_link(p_token text)
RETURNS TABLE (
  share_link_id uuid,
  org_id        uuid,
  org_name      text,
  title         text,
  message       text,
  show_prices   boolean,
  expires_at    timestamptz,
  revoked_at    timestamptz,
  has_passcode  boolean
)
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.id AS share_link_id,
    s.org_id,
    o.name AS org_name,
    s.title,
    s.message,
    s.show_prices,
    s.expires_at,
    s.revoked_at,
    (s.passcode_hash IS NOT NULL) AS has_passcode
  FROM share_links s
  JOIN organisations o ON o.id = s.org_id
  WHERE s.token = p_token
    AND s.deleted_at IS NULL
  LIMIT 1;
$$ LANGUAGE sql STABLE;
