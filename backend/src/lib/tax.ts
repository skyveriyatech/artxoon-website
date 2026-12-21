/**
 * GST calculation, Indian Financial Year (April–March), and gapless document numbering.
 * Matches Sections 3.5 and 5.3 of the ArtXoon SaaS Technical Specification.
 */

export interface LineTaxInput {
  qty: number;
  ratePaise: number;
  discountPaise: number;
  taxRateBp: number; // basis points, e.g. 1200 = 12%
}

export interface LineTaxResult {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  lineTotalPaise: number;
}

export function computeLineTax(
  line: LineTaxInput,
  opts: {
    taxRegistered: boolean;
    orgStateCode: string | null;
    placeOfSupply: string | null;
  }
): LineTaxResult {
  const gross = Math.round(line.qty * line.ratePaise);
  const taxablePaise = Math.max(0, gross - line.discountPaise);

  if (!opts.taxRegistered || line.taxRateBp <= 0) {
    return {
      taxablePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      lineTotalPaise: taxablePaise,
    };
  }

  const totalTaxPaise = Math.round((taxablePaise * line.taxRateBp) / 10_000);
  const isIntraState =
    Boolean(opts.orgStateCode) &&
    Boolean(opts.placeOfSupply) &&
    opts.orgStateCode === opts.placeOfSupply;

  if (isIntraState) {
    const cgstPaise = Math.floor(totalTaxPaise / 2);
    const sgstPaise = totalTaxPaise - cgstPaise;
    return {
      taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalTaxPaise,
      lineTotalPaise: taxablePaise + totalTaxPaise,
    };
  }

  return {
    taxablePaise,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: totalTaxPaise,
    totalTaxPaise,
    lineTotalPaise: taxablePaise + totalTaxPaise,
  };
}

/**
 * Compute Indian Financial Year string (e.g. "2026-27") from a date.
 * Default start month is 4 (April).
 */
export function getFinancialYear(date: Date = new Date(), startMonth = 4): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  if (month >= startMonth) {
    const nextShort = String((year + 1) % 100).padStart(2, "0");
    return `${year}-${nextShort}`;
  }
  const currShort = String(year % 100).padStart(2, "0");
  return `${year - 1}-${currShort}`;
}

/**
 * Format a sequential gapless document number (e.g. "AX/2026-27/0001").
 */
export function formatDocumentNumber(
  prefix: string,
  fy: string,
  seq: number,
  pad = 4
): string {
  return `${prefix}/${fy}/${String(seq).padStart(pad, "0")}`;
}
