// Indian formatting utilities per ArtXoon Technical Specification (Sections 3.5 & 8.1)

/**
 * Format integer paise as Indian Rupee string (e.g. ₹12,50,000)
 */
export function formatINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}

/**
 * Format ISO date string as dd-mm-yyyy (IST)
 */
export function formatDateIN(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * Convert integer rupees to Indian numbering words (Lakh, Crore)
 */
export function amountInWordsINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  if (rupees === 0) return "Zero Rupees Only";

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`.trim();
  };

  const threeDigits = (n: number): string => {
    if (n < 100) return twoDigits(n);
    return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? " " + twoDigits(n % 100) : ""}`.trim();
  };

  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;

  if (crore > 0) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigits(rest));

  return `${parts.join(" ")} Rupees Only`;
}

/**
 * Compute GST split (CGST + SGST for intra-state, IGST for inter-state)
 */
export function computeGST(
  taxablePaise: number,
  taxRateBp: number,
  orgStateCode: string,
  placeOfSupplyCode: string,
  taxRegistered: boolean
) {
  if (!taxRegistered) {
    return { cgst_paise: 0, sgst_paise: 0, igst_paise: 0, total_tax_paise: 0 };
  }
  const totalTax = Math.round((taxablePaise * taxRateBp) / 10000);
  if (orgStateCode === placeOfSupplyCode) {
    const cgst = Math.floor(totalTax / 2);
    const sgst = totalTax - cgst;
    return { cgst_paise: cgst, sgst_paise: sgst, igst_paise: 0, total_tax_paise: totalTax };
  }
  return { cgst_paise: 0, sgst_paise: 0, igst_paise: totalTax, total_tax_paise: totalTax };
}

/**
 * Compute artwork record completeness score (0-100%)
 */
export function computeCompleteness(artwork: {
  title?: string;
  artist_name?: string;
  year?: string;
  medium?: string;
  height?: number;
  width?: number;
  price_paise?: number;
  image_url?: string;
  provenance?: unknown[];
  documents?: unknown[];
}): number {
  const checks = [
    Boolean(artwork.title),
    Boolean(artwork.artist_name),
    Boolean(artwork.year),
    Boolean(artwork.medium),
    Boolean(artwork.height && artwork.width),
    Boolean(artwork.price_paise && artwork.price_paise > 0),
    Boolean(artwork.image_url),
    Boolean(artwork.provenance && artwork.provenance.length > 0),
    Boolean(artwork.documents && artwork.documents.length > 0),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}
