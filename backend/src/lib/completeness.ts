/**
 * Artwork record completeness score (0–100%) per Section 3.1.
 * Target for pilots: >= 95%.
 */
export interface CompletenessInput {
  title?: string | null;
  artist_contact_id?: string | null;
  year?: string | null;
  medium?: string | null;
  height?: number | string | null;
  width?: number | string | null;
  price_paise?: number | bigint | null;
  image_count?: number;
  provenance_count?: number;
  document_count?: number;
}

export function computeCompleteness(input: CompletenessInput): number {
  const checks = [
    Boolean(input.title && input.title.trim().length > 0),
    Boolean(input.artist_contact_id),
    Boolean(input.year && input.year.trim().length > 0),
    Boolean(input.medium && input.medium.trim().length > 0),
    Boolean(input.height && Number(input.height) > 0 && input.width && Number(input.width) > 0),
    Boolean(input.price_paise !== null && input.price_paise !== undefined && Number(input.price_paise) > 0),
    Boolean((input.image_count ?? 0) > 0),
    Boolean((input.provenance_count ?? 0) > 0),
    Boolean((input.document_count ?? 0) > 0),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}
