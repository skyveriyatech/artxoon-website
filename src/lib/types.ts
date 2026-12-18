// Core domain types matching ArtXoon SaaS v1 Technical Specification (Section 4)

export type OrgType = "gallery" | "studio" | "artist" | "consultant";
export type Role = "owner" | "admin" | "staff" | "viewer" | "operator";

export type ArtworkStatus =
  | "Available"
  | "Reserved"
  | "On consignment in"
  | "On consignment out"
  | "On loan"
  | "Sold"
  | "Not for sale"
  | "Archived";

export type AgreementType =
  | "representation"
  | "consignment_in"
  | "consignment_out"
  | "loan"
  | "sale";

export type ConsignmentStatus =
  | "Pending"
  | "Active"
  | "Extended"
  | "Returned"
  | "Sold"
  | "Expired";

export type EnquirySource =
  | "share_link"
  | "walk_in"
  | "whatsapp"
  | "email"
  | "fair"
  | "referral";

export type EnquiryStage =
  | "New"
  | "Contacted"
  | "Viewing"
  | "Offer"
  | "Won"
  | "Lost";

export type EventType = "opening" | "viewing" | "fair" | "talk" | "other";
export type GuestStatus = "Invited" | "Confirmed" | "Declined" | "Attended" | "No-show";

export type SalesDocType = "quotation" | "proforma" | "tax_invoice" | "credit_note";
export type PaymentStatus = "Unpaid" | "Part-paid" | "Paid" | "Cancelled";
export type PaymentMode = "bank_transfer" | "upi" | "cheque" | "card" | "cash";

export interface Organisation {
  id: string;
  name: string;
  type: OrgType;
  gstin: string;
  state_code: string; // e.g. "27" for Maharashtra, "07" for Delhi
  state_name: string;
  tax_registered: boolean;
  fy_start_month: number; // 4 for April
  invoice_prefix: string;
  inventory_prefix: string;
  plan_id: "artist" | "studio" | "gallery" | "enterprise";
  address: string;
  email: string;
  phone: string;
}

export interface Member {
  id: string;
  org_id: string;
  user_id: string;
  name: string;
  email: string;
  role: Role;
  two_fa_enabled: boolean;
  last_login_at: string;
}

export interface Contact {
  id: string;
  org_id: string;
  kind: "person" | "organisation";
  display_name: string;
  first_name?: string;
  last_name?: string;
  emails: string[];
  phones: string[];
  occupation?: string;
  parent_org_contact_id?: string;
  website?: string;
  city?: string;
  country?: string;
  bio?: string;
  tags: string[];
  source?: string;
  marketing_consent: {
    granted: boolean;
    date?: string;
    method?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface ProvenanceEntry {
  id: string;
  artwork_id: string;
  event_type: "created" | "sold" | "gifted" | "exhibited" | "loaned" | "restored";
  holder_contact_id?: string;
  holder_name: string;
  date_from: string;
  date_to?: string;
  date_precision: "day" | "month" | "year" | "circa";
  description: string;
  supersedes_id?: string;
  created_at: string;
}

export interface ArtworkDocument {
  id: string;
  artwork_id: string;
  doc_type:
    | "purchase_invoice"
    | "agreement"
    | "condition_report"
    | "exhibition_record"
    | "insurance"
    | "valuation"
    | "other";
  title: string;
  current_version: number;
  file_name: string;
  uploaded_at: string;
}

export interface Certificate {
  id: string;
  org_id: string;
  artwork_id: string;
  cert_no: string;
  issued_at: string;
  signatory_name: string;
  verify_token: string;
  status: "valid" | "revoked";
  revoked_reason?: string;
}

export interface Artwork {
  id: string;
  org_id: string;
  inventory_no: string;
  title: string;
  artist_contact_id: string;
  artist_name: string;
  year: string;
  medium: string;
  height?: number;
  width?: number;
  depth?: number;
  unit: "cm" | "in";
  edition_type: "unique" | "edition";
  edition_no?: number;
  edition_size?: number;
  signature?: string;
  description?: string;
  price_paise: number;
  currency: string;
  cost_paise?: number;
  status: ArtworkStatus;
  location_name: string;
  tags: string[];
  image_url: string;
  completeness_pct: number;
  provenance: ProvenanceEntry[];
  documents: ArtworkDocument[];
  created_at: string;
  updated_at: string;
}

export interface Agreement {
  id: string;
  org_id: string;
  type: AgreementType;
  counterparty_contact_id: string;
  counterparty_name: string;
  start_date: string;
  end_date: string;
  commission_pct: number;
  terms: string;
  signed: boolean;
  status: ConsignmentStatus;
  artwork_ids: string[];
  created_at: string;
}

export interface Enquiry {
  id: string;
  org_id: string;
  contact_id: string;
  contact_name: string;
  artwork_ids: string[];
  source: EnquirySource;
  stage: EnquiryStage;
  value_paise: number;
  owner_name: string;
  notes: string;
  next_follow_up_at: string;
  created_at: string;
  updated_at: string;
}

export interface ArtEvent {
  id: string;
  org_id: string;
  name: string;
  type: EventType;
  starts_at: string;
  venue: string;
  note?: string;
  artwork_ids: string[];
  guests: {
    id: string;
    contact_id: string;
    contact_name: string;
    email?: string;
    status: GuestStatus;
    plus_ones: number;
    checked_in_at?: string;
    note?: string;
  }[];
}

export interface SalesLine {
  id: string;
  artwork_id?: string;
  description: string;
  hsn_sac: string;
  qty: number;
  rate_paise: number;
  discount_paise: number;
  tax_rate_bp: number; // basis points, e.g. 1200 = 12%
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
}

export interface Payment {
  id: string;
  paid_on: string;
  amount_paise: number;
  mode: PaymentMode;
  reference: string;
}

export interface SalesDocument {
  id: string;
  org_id: string;
  doc_type: SalesDocType;
  number: string;
  fy: string;
  buyer_contact_id: string;
  buyer_name: string;
  buyer_gstin?: string;
  place_of_supply: string; // state code e.g. "27"
  place_of_supply_name: string;
  issue_date: string;
  due_date: string;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  status: "Draft" | "Issued" | "Cancelled";
  payment_status: PaymentStatus;
  locked_at?: string;
  converted_from_id?: string;
  credits_invoice_id?: string;
  lines: SalesLine[];
  payments: Payment[];
  created_at: string;
}

export interface ShareLink {
  id: string;
  org_id: string;
  token: string;
  title: string;
  message?: string;
  show_prices: boolean;
  expires_at?: string;
  passcode_protected: boolean;
  revoked_at?: string;
  artwork_ids: string[];
  views_count: number;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_name: string;
  actor_kind: "user" | "operator" | "system";
  entity_type: string;
  entity_id: string;
  action: string;
  at: string;
}
