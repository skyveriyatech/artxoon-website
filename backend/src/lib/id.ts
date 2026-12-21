import crypto from "node:crypto";

/**
 * Generate a random token with at least 128 bits of entropy (default 24 bytes = 192 bits).
 * Used for share links, COA verification tokens, and magic links (Section 3.6).
 */
export function randomToken(prefix = "", bytes = 24): string {
  const raw = crypto.randomBytes(bytes).toString("base64url");
  return prefix ? `${prefix}_${raw}` : raw;
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * RFC 9562 UUID v7 generator in Node.js (time-sortable primary keys, Section 4).
 */
export function uuidv7(): string {
  const bytes = crypto.randomBytes(16);
  const now = BigInt(Date.now());
  bytes[0] = Number((now >> 40n) & 0xffn);
  bytes[1] = Number((now >> 32n) & 0xffn);
  bytes[2] = Number((now >> 24n) & 0xffn);
  bytes[3] = Number((now >> 16n) & 0xffn);
  bytes[4] = Number((now >> 8n) & 0xffn);
  bytes[5] = Number(now & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
