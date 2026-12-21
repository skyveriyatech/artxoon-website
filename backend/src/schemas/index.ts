import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const artworkStatusSchema = z.enum([
  "Available",
  "Reserved",
  "On consignment in",
  "On consignment out",
  "On loan",
  "Sold",
  "Not for sale",
  "Archived",
]);

export const createArtworkSchema = z.object({
  inventory_no: z.string().min(1).max(64).optional(),
  title: z.string().min(1).max(300),
  artist_contact_id: z.string().uuid().optional().nullable(),
  year: z.string().max(32).optional().nullable(),
  medium: z.string().max(300).optional().nullable(),
  height: z.coerce.number().nonnegative().optional().nullable(),
  width: z.coerce.number().nonnegative().optional().nullable(),
  depth: z.coerce.number().nonnegative().optional().nullable(),
  unit: z.enum(["cm", "in"]).default("cm"),
  edition_type: z.enum(["unique", "edition"]).default("unique"),
  edition_no: z.coerce.number().int().positive().optional().nullable(),
  edition_size: z.coerce.number().int().positive().optional().nullable(),
  signature: z.string().max(500).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  price_paise: z.coerce.number().int().nonnegative().optional().nullable(),
  currency: z.string().length(3).default("INR"),
  cost_paise: z.coerce.number().int().nonnegative().optional().nullable(),
  location_id: z.string().uuid().optional().nullable(),
  tags: z.array(z.string()).default([]),
  custom: z.record(z.unknown()).default({}),
});

export const updateArtworkSchema = createArtworkSchema.partial();

export const artworkStatusChangeSchema = z.object({
  status: artworkStatusSchema,
  note: z.string().max(1000).optional(),
});

export const artworkMoveSchema = z.object({
  to_location_id: z.string().uuid(),
  note: z.string().max(1000).optional(),
});

export const provenanceEntrySchema = z.object({
  event_type: z.enum(["created", "sold", "gifted", "exhibited", "loaned", "restored"]),
  holder_contact_id: z.string().uuid().optional().nullable(),
  date_from: z.string().optional().nullable(),
  date_to: z.string().optional().nullable(),
  date_precision: z.enum(["day", "month", "year", "circa"]).default("year"),
  description: z.string().max(2000).optional().nullable(),
  supersedes_id: z.string().uuid().optional().nullable(),
});

export const createContactSchema = z.object({
  kind: z.enum(["person", "organisation"]).default("person"),
  display_name: z.string().min(1).max(300),
  first_name: z.string().max(150).optional().nullable(),
  last_name: z.string().max(150).optional().nullable(),
  emails: z.array(z.string().email()).default([]),
  phones: z.array(z.string()).default([]),
  occupation: z.string().max(200).optional().nullable(),
  parent_org_contact_id: z.string().uuid().optional().nullable(),
  website: z.string().max(500).optional().nullable(),
  socials: z.record(z.string()).default({}),
  city: z.string().max(150).optional().nullable(),
  country: z.string().max(150).default("India"),
  bio: z.string().max(3000).optional().nullable(),
  tags: z.array(z.string()).default([]),
  source: z.string().max(150).optional().nullable(),
  custom: z.record(z.unknown()).default({}),
});

export const updateContactSchema = createContactSchema.partial();

export const consentSchema = z.object({
  channel: z.enum(["email", "phone", "whatsapp"]),
  granted: z.boolean(),
  method: z.string().min(1).max(200),
});

export const mergeContactsSchema = z.object({
  keep_id: z.string().uuid(),
  merge_id: z.string().uuid(),
  overrides: z.record(z.unknown()).default({}),
});

export const createAgreementSchema = z.object({
  type: z.enum(["representation", "consignment_in", "consignment_out", "loan", "sale"]),
  counterparty_contact_id: z.string().uuid(),
  start_date: z.string(),
  end_date: z.string().optional().nullable(),
  commission_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  terms: z.string().max(10000).optional().nullable(),
  status: z.enum(["Pending", "Active", "Extended", "Returned", "Sold", "Expired"]).default("Pending"),
});

export const agreementItemSchema = z.object({
  artwork_id: z.string().uuid(),
  agreed_price_paise: z.coerce.number().int().nonnegative().optional().nullable(),
  artist_share_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  consignment_status: z
    .enum(["Pending", "Active", "Extended", "Returned", "Sold", "Expired"])
    .default("Pending"),
});

export const createEnquirySchema = z.object({
  contact_id: z.string().uuid(),
  source: z.enum(["share_link", "walk_in", "whatsapp", "email", "fair", "referral"]),
  stage: z.enum(["New", "Contacted", "Viewing", "Offer", "Won", "Lost"]).default("New"),
  value_paise: z.coerce.number().int().nonnegative().optional().nullable(),
  owner_user_id: z.string().uuid().optional().nullable(),
  next_follow_up_at: z.string().optional().nullable(),
  lost_reason: z.string().max(1000).optional().nullable(),
  artwork_ids: z.array(z.string().uuid()).default([]),
});

export const createEventSchema = z.object({
  name: z.string().min(1).max(300),
  type: z.enum(["opening", "viewing", "fair", "talk", "other"]),
  starts_at: z.string(),
  ends_at: z.string().optional().nullable(),
  venue: z.string().max(500).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
  artwork_ids: z.array(z.string().uuid()).default([]),
});

export const addGuestSchema = z.object({
  contact_id: z.string().uuid(),
  status: z.enum(["Invited", "Confirmed", "Declined", "Attended", "No-show"]).default("Invited"),
  plus_ones: z.coerce.number().int().min(0).default(0),
  note: z.string().max(1000).optional().nullable(),
});

export const salesLineSchema = z.object({
  artwork_id: z.string().uuid().optional().nullable(),
  description: z.string().min(1).max(500),
  hsn_sac: z.string().max(16).optional().nullable(),
  qty: z.coerce.number().positive().default(1),
  rate_paise: z.coerce.number().int().nonnegative(),
  discount_paise: z.coerce.number().int().nonnegative().default(0),
  tax_rate_bp: z.coerce.number().int().min(0).max(10000).optional(),
});

export const createSalesDocSchema = z.object({
  doc_type: z.enum(["quotation", "proforma", "tax_invoice", "credit_note"]),
  buyer_contact_id: z.string().uuid(),
  buyer_gstin: z.string().max(20).optional().nullable(),
  place_of_supply: z.string().max(10).optional().nullable(),
  issue_date: z.string().optional().nullable(),
  due_date: z.string().optional().nullable(),
  enquiry_id: z.string().uuid().optional().nullable(),
  lines: z.array(salesLineSchema).min(1),
});

export const recordPaymentSchema = z.object({
  paid_on: z.string(),
  amount_paise: z.coerce.number().int().positive(),
  mode: z.enum(["bank_transfer", "upi", "cheque", "card", "cash"]),
  reference: z.string().max(200).optional().nullable(),
});

export const createShareLinkSchema = z.object({
  title: z.string().min(1).max(300),
  message: z.string().max(3000).optional().nullable(),
  show_prices: z.boolean().default(false),
  expires_at: z.string().optional().nullable(),
  passcode: z.string().min(4).max(64).optional().nullable(),
  artwork_ids: z.array(z.string().uuid()).min(1),
});

export const publicEnquirySchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(32).optional().nullable(),
  message: z.string().min(1).max(2000),
  artwork_id: z.string().uuid().optional().nullable(),
});

export const presignFileSchema = z.object({
  file_name: z.string().min(1).max(255),
  mime: z.string().min(1).max(150),
  size_bytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
});

export const createDocumentSchema = z.object({
  entity_type: z.enum(["artwork", "agreement", "contact"]),
  entity_id: z.string().uuid(),
  doc_type: z.enum([
    "purchase_invoice",
    "agreement",
    "condition_report",
    "exhibition_record",
    "insurance",
    "valuation",
    "other",
  ]),
  title: z.string().min(1).max(300),
  file_id: z.string().uuid(),
  note: z.string().max(1000).optional().nullable(),
});

export const issueCertificateSchema = z.object({
  signatory_name: z.string().min(1).max(200),
  template_id: z.string().uuid().optional().nullable(),
});

export const revokeCertificateSchema = z.object({
  reason: z.string().min(1).max(1000),
});

export const createOrgSchema = z.object({
  name: z.string().min(1).max(200),
  type: z.enum(["gallery", "studio", "artist", "consultant"]),
  gstin: z.string().max(20).optional().nullable(),
  state_code: z.string().max(4).optional().nullable(),
  tax_registered: z.boolean().default(false),
  fy_start_month: z.coerce.number().int().min(1).max(12).default(4),
  settings: z.record(z.unknown()).default({}),
});
