/**
 * Integer paise money utilities (Section 4 & 3.5).
 * Never store or compute money with floating-point numbers.
 */

export function formatINR(paise: bigint | number): string {
  const value = typeof paise === "bigint" ? Number(paise) : paise;
  const rupees = Math.round(value / 100);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}

/**
 * Convert integer paise to Indian numbering words (Lakh, Crore).
 */
export function amountInWordsINR(paise: bigint | number): string {
  const raw = typeof paise === "bigint" ? Number(paise) : paise;
  const isNegative = raw < 0;
  const totalPaise = Math.abs(Math.round(raw));
  const rupees = Math.floor(totalPaise / 100);
  const remPaise = totalPaise % 100;

  if (rupees === 0 && remPaise === 0) return "Zero Rupees Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`.trim();
  };

  const threeDigits = (n: number): string => {
    if (n < 100) return twoDigits(n);
    return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? " " + twoDigits(n % 100) : ""}`.trim();
  };

  const numberToIndianWords = (num: number): string => {
    const parts: string[] = [];
    const crore = Math.floor(num / 10_000_000);
    const lakh = Math.floor((num % 10_000_000) / 100_000);
    const thousand = Math.floor((num % 100_000) / 1_000);
    const rest = num % 1_000;

    if (crore > 0) parts.push(`${numberToIndianWords(crore)} Crore`);
    if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest > 0) parts.push(threeDigits(rest));
    return parts.join(" ");
  };

  const prefix = isNegative ? "Minus " : "";
  const rupeePart = rupees > 0 ? `${numberToIndianWords(rupees)} Rupees` : "";
  const paisePart = remPaise > 0 ? `${twoDigits(remPaise)} Paise` : "";
  const joined = [rupeePart, paisePart].filter(Boolean).join(" and ");
  return `${prefix}${joined} Only`;
}

/**
 * Format an ISO date string as dd-mm-yyyy in IST (Section 8.1).
 */
export function formatDateIST(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(d);
  const dd = parts.find((p) => p.type === "day")?.value ?? "";
  const mm = parts.find((p) => p.type === "month")?.value ?? "";
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "";
  return `${dd}-${mm}-${yyyy}`;
}
