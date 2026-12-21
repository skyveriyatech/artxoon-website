import { amountInWordsINR, formatDateIST, formatINR } from "../lib/money.js";

/**
 * HTML templates for Playwright/Chromium PDF rendering in the job worker
 * (Sections 2.2, 2.3, 3.1, 3.4 & 3.5).
 */

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderCoaHtml(params: {
  orgName: string;
  certNo: string;
  title: string;
  artistName: string;
  year: string;
  medium: string;
  dimensions: string;
  signatoryName: string;
  issuedAt: string;
  verifyUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>COA ${escapeHtml(params.certNo)}</title>
  <style>
    body { font-family: Georgia, serif; color: #1D252D; padding: 48px; }
    .frame { border: 1px solid #6C7A89; padding: 40px; }
    .eyebrow { font-family: sans-serif; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #6C7A89; }
    h1 { font-size: 32px; margin: 12px 0; }
    .meta { margin-top: 24px; font-family: sans-serif; font-size: 13px; line-height: 1.7; }
    .footer { margin-top: 40px; border-top: 1px solid #CBD5E1; padding-top: 16px; font-family: sans-serif; font-size: 11px; color: #5A6775; }
  </style>
</head>
<body>
  <div class="frame">
    <p class="eyebrow">${escapeHtml(params.orgName)} · Certificate of Authenticity</p>
    <h1>${escapeHtml(params.title)}</h1>
    <div class="meta">
      <p><strong>Certificate No:</strong> ${escapeHtml(params.certNo)}</p>
      <p><strong>Artist:</strong> ${escapeHtml(params.artistName)}</p>
      <p><strong>Year:</strong> ${escapeHtml(params.year)}</p>
      <p><strong>Medium:</strong> ${escapeHtml(params.medium)}</p>
      <p><strong>Dimensions:</strong> ${escapeHtml(params.dimensions)}</p>
      <p><strong>Issued On:</strong> ${escapeHtml(formatDateIST(params.issuedAt))}</p>
      <p><strong>Signatory:</strong> ${escapeHtml(params.signatoryName)}</p>
      <p><strong>Verify Online:</strong> ${escapeHtml(params.verifyUrl)}</p>
    </div>
    <p class="footer">Authenticity is certified by the issuing gallery/studio (${escapeHtml(params.orgName)}), not by ArtXoon.</p>
  </div>
</body>
</html>`;
}

export function renderInvoiceHtml(params: {
  orgName: string;
  orgGstin: string;
  number: string;
  issueDate: string;
  buyerName: string;
  buyerGstin?: string;
  placeOfSupply: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  lines: Array<{
    description: string;
    hsnSac: string;
    qty: number;
    ratePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
  }>;
}): string {
  const rows = params.lines
    .map(
      (l) => `<tr>
        <td>${escapeHtml(l.description)}</td>
        <td>${escapeHtml(l.hsnSac)}</td>
        <td style="text-align:right">${l.qty}</td>
        <td style="text-align:right">${formatINR(l.ratePaise)}</td>
        <td style="text-align:right">${formatINR(l.cgstPaise + l.sgstPaise + l.igstPaise)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(params.number)}</title>
  <style>
    body { font-family: sans-serif; color: #1D252D; padding: 40px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { border-bottom: 1px solid #CBD5E1; padding: 10px 8px; text-align: left; }
    .totals { margin-top: 20px; text-align: right; }
  </style>
</head>
<body>
  <h1>Tax Invoice</h1>
  <p><strong>${escapeHtml(params.orgName)}</strong> · GSTIN: ${escapeHtml(params.orgGstin)}</p>
  <p>Invoice No: <strong>${escapeHtml(params.number)}</strong> · Date: ${escapeHtml(formatDateIST(params.issueDate))}</p>
  <p>Bill To: <strong>${escapeHtml(params.buyerName)}</strong> ${params.buyerGstin ? `· GSTIN: ${escapeHtml(params.buyerGstin)}` : ""} · Place of Supply: ${escapeHtml(params.placeOfSupply)}</p>
  <table>
    <thead><tr><th>Description</th><th>HSN/SAC</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">GST</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <p>Taxable Value: ${formatINR(params.subtotalPaise)}</p>
    <p>Total GST: ${formatINR(params.taxPaise)}</p>
    <p><strong>Grand Total: ${formatINR(params.totalPaise)}</strong></p>
    <p><em>${escapeHtml(amountInWordsINR(params.totalPaise))}</em></p>
  </div>
</body>
</html>`;
}

export function renderGuestListHtml(params: {
  orgName: string;
  eventName: string;
  venue: string;
  startsAt: string;
  guests: Array<{ name: string; status: string; plusOnes: number; note?: string }>;
}): string {
  const sorted = [...params.guests].sort((a, b) => a.name.localeCompare(b.name));
  const rows = sorted
    .map(
      (g) => `<tr>
        <td>${escapeHtml(g.name)}</td>
        <td>${escapeHtml(g.status)}</td>
        <td>${g.plusOnes}</td>
        <td>${escapeHtml(g.note ?? "")}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Guest List — ${escapeHtml(params.eventName)}</title>
  <style>
    body { font-family: sans-serif; color: #1D252D; padding: 36px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border-bottom: 1px solid #CBD5E1; padding: 8px 6px; text-align: left; }
  </style>
</head>
<body>
  <p style="text-transform:uppercase;letter-spacing:0.15em;color:#6C7A89;font-size:10px">${escapeHtml(params.orgName)}</p>
  <h1>${escapeHtml(params.eventName)}</h1>
  <p>${escapeHtml(params.venue)} · ${escapeHtml(formatDateIST(params.startsAt))}</p>
  <table>
    <thead><tr><th>Guest</th><th>Status</th><th>Plus-Ones</th><th>Notes</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}
