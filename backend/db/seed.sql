-- ArtXoon SaaS v1 — Seed Data (Plans, Global Tax Rates, Templates, Sample Tenant)

-- Plans (Section 7 — prices stored as data, not code)
INSERT INTO plans (code, name, target, price_paise_min, price_paise_max, trial_days, max_users, max_artworks, max_storage_bytes)
VALUES
  ('artist',     'Artist',     'Independent artists',            49900,   99900,  0,  1,    300,   5368709120),
  ('studio',     'Studio',     'Studios and small galleries',   149900,  249900,  0,  3,   1500,  26843545600),
  ('gallery',    'Gallery',    'Established galleries',         399900,  699900,  0, 10,  10000, 107374182400),
  ('enterprise', 'Enterprise', 'Large galleries & institutions', NULL,    NULL,   0, NULL, NULL, NULL),
  ('pilot',      'Founding Pilot', '60-day pilot (credited)',   750000,  750000, 60,  5,   1000,  26843545600)
ON CONFLICT (code) DO NOTHING;

-- Global default GST tax rates (configurable, CA-reviewed before live invoices)
INSERT INTO tax_rates (org_id, hsn_sac, rate_bp, valid_from)
SELECT NULL, v.hsn_sac, v.rate_bp, '2026-04-01'::date
FROM (VALUES
  ('9701', 1200), -- Paintings, drawings, pastels (12%)
  ('9702', 1200), -- Original engravings, prints, lithographs (12%)
  ('9703', 1200), -- Original sculptures and statuary (12%)
  ('9983', 1800), -- Services: framing, consulting, logistics (18%)
  ('9965', 1800)  -- Transport/shipping services (18%)
) AS v(hsn_sac, rate_bp)
WHERE NOT EXISTS (
  SELECT 1 FROM tax_rates t WHERE t.org_id IS NULL AND t.hsn_sac = v.hsn_sac
);

-- Global default HTML templates (COA, Invoice, Guest List)
INSERT INTO templates (org_id, kind, name, html, version)
SELECT NULL, v.kind, v.name, v.html, 1
FROM (VALUES
  ('coa',        'Classic Archival COA',   '<html><body><h1>Certificate of Authenticity</h1><p>{{cert_no}} — {{title}} by {{artist}}</p></body></html>'),
  ('invoice',    'Indian GST Tax Invoice', '<html><body><h1>Tax Invoice</h1><p>{{number}} — Total {{total}}</p></body></html>'),
  ('guest_list', 'A4 Alphabetical Guests', '<html><body><h1>Guest List: {{event_name}}</h1></body></html>')
) AS v(kind, name, html)
WHERE NOT EXISTS (
  SELECT 1 FROM templates t WHERE t.org_id IS NULL AND t.kind = v.kind
);
