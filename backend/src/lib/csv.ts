/**
 * Safe CSV serializer with formula-injection neutralization.
 */
function escapeCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCSV(headers: string[], rows: unknown[][]): string {
  const head = headers.map(escapeCell).join(",");
  const body = rows.map((row) => row.map(escapeCell).join(","));
  return [head, ...body].join("\n");
}
