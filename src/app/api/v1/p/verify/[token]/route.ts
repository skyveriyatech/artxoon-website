import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const store = getStore();
  const cert = store.certificates.find((c) => c.verify_token === token);
  if (!cert) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Certificate not found" } },
      { status: 404 }
    );
  }
  const artwork = store.artworks.find((a) => a.id === cert.artwork_id);
  // Public verification page: shows number, title, artist, issue date, status — NO price or owner
  return NextResponse.json({
    data: {
      cert_no: cert.cert_no,
      issued_at: cert.issued_at,
      status: cert.status,
      revoked_reason: cert.revoked_reason,
      signatory_name: cert.signatory_name,
      org_name: store.org.name,
      artwork: artwork
        ? {
            title: artwork.title,
            artist_name: artwork.artist_name,
            year: artwork.year,
            medium: artwork.medium,
            image_url: artwork.image_url,
          }
        : null,
    },
  });
}
