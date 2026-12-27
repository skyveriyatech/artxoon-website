import { describe, expect, it } from "vitest";
import { computeLineTax, getFinancialYear, formatDocumentNumber } from "../src/lib/tax.js";
import { amountInWordsINR, formatDateIST, formatINR } from "../src/lib/money.js";
import { computeCompleteness } from "../src/lib/completeness.js";
import { canPerform, sanitizeArtworkForRole } from "../src/lib/permissions.js";
import { toCSV, parseCSV } from "../src/lib/csv.js";
import {
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
  encryptSecret,
  decryptSecret,
  buildOtpAuthUri,
} from "../src/lib/totp.js";

describe("GST tax calculation", () => {
  it("splits intra-state tax evenly into CGST + SGST", () => {
    const res = computeLineTax(
      { qty: 1, ratePaise: 100_000_00, discountPaise: 0, taxRateBp: 1200 },
      { taxRegistered: true, orgStateCode: "27", placeOfSupply: "27" }
    );
    expect(res.taxablePaise).toBe(100_000_00);
    expect(res.cgstPaise).toBe(6_000_00);
    expect(res.sgstPaise).toBe(6_000_00);
    expect(res.igstPaise).toBe(0);
    expect(res.lineTotalPaise).toBe(112_000_00);
  });

  it("applies IGST for inter-state supply", () => {
    const res = computeLineTax(
      { qty: 1, ratePaise: 100_000_00, discountPaise: 0, taxRateBp: 1200 },
      { taxRegistered: true, orgStateCode: "27", placeOfSupply: "07" }
    );
    expect(res.cgstPaise).toBe(0);
    expect(res.sgstPaise).toBe(0);
    expect(res.igstPaise).toBe(12_000_00);
    expect(res.lineTotalPaise).toBe(112_000_00);
  });

  it("applies line discount before computing tax", () => {
    const res = computeLineTax(
      { qty: 2, ratePaise: 50_000_00, discountPaise: 10_000_00, taxRateBp: 1800 },
      { taxRegistered: true, orgStateCode: "27", placeOfSupply: "27" }
    );
    expect(res.taxablePaise).toBe(90_000_00);
    expect(res.totalTaxPaise).toBe(16_200_00);
    expect(res.cgstPaise + res.sgstPaise).toBe(16_200_00);
  });

  it("charges zero tax when organisation is unregistered", () => {
    const res = computeLineTax(
      { qty: 1, ratePaise: 100_000_00, discountPaise: 0, taxRateBp: 1200 },
      { taxRegistered: false, orgStateCode: "27", placeOfSupply: "07" }
    );
    expect(res.totalTaxPaise).toBe(0);
    expect(res.lineTotalPaise).toBe(100_000_00);
  });

  it("handles odd paise tax rounding without losing a paisa", () => {
    const res = computeLineTax(
      { qty: 1, ratePaise: 101, discountPaise: 0, taxRateBp: 1200 },
      { taxRegistered: true, orgStateCode: "27", placeOfSupply: "27" }
    );
    expect(res.cgstPaise + res.sgstPaise).toBe(res.totalTaxPaise);
  });
});

describe("Indian financial year & numbering", () => {
  it("maps April–December to current-next FY", () => {
    expect(getFinancialYear(new Date("2026-04-01T00:00:00Z"))).toBe("2026-27");
    expect(getFinancialYear(new Date("2026-12-21T00:00:00Z"))).toBe("2026-27");
  });

  it("maps January–March to previous-current FY", () => {
    expect(getFinancialYear(new Date("2027-03-31T00:00:00Z"))).toBe("2026-27");
  });

  it("formats gapless sequential numbers", () => {
    expect(formatDocumentNumber("AX", "2026-27", 1)).toBe("AX/2026-27/0001");
    expect(formatDocumentNumber("COA", "2026-27", 42)).toBe("COA/2026-27/0042");
  });
});

describe("Indian money & date formatting", () => {
  it("formats INR with Indian grouping", () => {
    expect(formatINR(1_250_000_00)).toContain("12,50,000");
  });

  it("converts paise to Indian numbering words (Lakh, Crore)", () => {
    expect(amountInWordsINR(0)).toBe("Zero Rupees Only");
    expect(amountInWordsINR(1_250_000_00)).toBe("Twelve Lakh Fifty Thousand Rupees Only");
    expect(amountInWordsINR(2_050_000_000)).toBe("Two Crore Five Lakh Rupees Only");
    expect(amountInWordsINR(12550)).toBe("One Hundred Twenty Five Rupees and Fifty Paise Only");
  });

  it("formats dates as dd-mm-yyyy in IST", () => {
    expect(formatDateIST("2026-12-21T20:00:00Z")).toBe("22-12-2026");
  });
});

describe("Completeness score", () => {
  it("scores 100% when all required fields and records are present", () => {
    expect(
      computeCompleteness({
        title: "Monsoon Study",
        artist_contact_id: "019412a0-7b1e-7000-8000-000000000001",
        year: "2026",
        medium: "Oil on linen",
        height: 120,
        width: 90,
        price_paise: 500_000_00,
        image_count: 3,
        provenance_count: 1,
        document_count: 1,
      })
    ).toBe(100);
  });

  it("scores 0% when empty", () => {
    expect(computeCompleteness({})).toBe(0);
  });
});

describe("RBAC permissions", () => {
  it("enforces owner/admin/staff/viewer/operator matrix", () => {
    expect(canPerform("owner", "billing_export_delete")).toBe(true);
    expect(canPerform("admin", "billing_export_delete")).toBe(false);
    expect(canPerform("staff", "manage_settings")).toBe(false);
    expect(canPerform("viewer", "view_cost_prices")).toBe(false);
    expect(canPerform("operator", "issue_docs", false)).toBe(false);
    expect(canPerform("operator", "issue_docs", true)).toBe(true);
  });

  it("strips cost_paise for viewers", () => {
    const artwork = { title: "Work", cost_paise: 500_000_00 };
    expect(sanitizeArtworkForRole(artwork, "viewer")).not.toHaveProperty("cost_paise");
    expect(sanitizeArtworkForRole(artwork, "staff")).toHaveProperty("cost_paise", 500_000_00);
  });
});

describe("CSV export safety", () => {
  it("neutralizes formula injection cells", () => {
    const csv = toCSV(["Name", "Formula"], [["Alice", "=SUM(A1:A2)"]]);
    expect(csv).toContain(`"'=SUM(A1:A2)"`);
  });

  it("parses quoted CSV fields, escaped quotes, and BOM", () => {
    const input = '\uFEFFtitle,price\r\n"Dusk, ""Malabar""",500000\r\n"Monsoon",250000\n';
    const { headers, rows } = parseCSV(input);
    expect(headers).toEqual(["title", "price"]);
    expect(rows).toEqual([
      ['Dusk, "Malabar"', "500000"],
      ["Monsoon", "250000"],
    ]);
  });
});

describe("TOTP 2FA", () => {
  it("generates, verifies, and rejects TOTP codes", () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, 1, now)).toBe(true);
    expect(verifyTotpCode(secret, code, 1, now + 30_000)).toBe(true);
    expect(verifyTotpCode(secret, code, 0, now + 60_000)).toBe(false);
    expect(verifyTotpCode(secret, "abcdef", 1, now)).toBe(false);
    expect(buildOtpAuthUri("owner@artxoon.com", secret)).toContain("otpauth://totp/");
  });

  it("encrypts and decrypts TOTP secrets with AES-256-GCM", () => {
    const secret = generateTotpSecret();
    const encrypted = `pending:${encryptSecret(secret)}`;
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);
  });
});
