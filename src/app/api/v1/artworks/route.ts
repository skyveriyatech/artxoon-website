import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/lib/store";
import { computeCompleteness } from "@/lib/format";

const createArtworkSchema = z.object({
  title: z.string().min(1),
  artist_contact_id: z.string().min(1),
  year: z.string().min(1),
  medium: z.string().min(1),
  height: z.number().optional(),
  width: z.number().optional(),
  depth: z.number().optional(),
  unit: z.enum(["cm", "in"]).default("cm"),
  edition_type: z.enum(["unique", "edition"]).default("unique"),
  price_paise: z.number().int().nonnegative(),
  cost_paise: z.number().int().nonnegative().optional(),
  location_name: z.string().default("Colaba Main Gallery"),
  image_url: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const store = getStore();
  const q = req.nextUrl.searchParams.get("q")?.toLowerCase() ?? "";
  const status = req.nextUrl.searchParams.get("status") ?? "";

  const filtered = store.artworks.filter((a) => {
    const matchesQ =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.artist_name.toLowerCase().includes(q) ||
      a.inventory_no.toLowerCase().includes(q);
    const matchesStatus = !status || a.status === status;
    return matchesQ && matchesStatus;
  });

  return NextResponse.json({ data: filtered, next_cursor: null });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createArtworkSchema.parse(body);
    const store = getStore();
    const artist = store.contacts.find((c) => c.id === parsed.artist_contact_id);
    const seq = store.inventorySeq++;
    const invNo = `${store.org.inventory_prefix}2026-${String(seq).padStart(3, "0")}`;
    const now = new Date().toISOString();

    const newArtwork = {
      id: `art-${Date.now()}`,
      org_id: store.org.id,
      inventory_no: invNo,
      title: parsed.title,
      artist_contact_id: parsed.artist_contact_id,
      artist_name: artist?.display_name ?? "Unknown Artist",
      year: parsed.year,
      medium: parsed.medium,
      height: parsed.height,
      width: parsed.width,
      depth: parsed.depth,
      unit: parsed.unit,
      edition_type: parsed.edition_type,
      price_paise: parsed.price_paise,
      currency: "INR",
      cost_paise: parsed.cost_paise,
      status: "Available" as const,
      location_name: parsed.location_name,
      tags: [],
      image_url:
        parsed.image_url ||
        "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=900&q=80",
      completeness_pct: 0,
      provenance: [],
      documents: [],
      created_at: now,
      updated_at: now,
    };

    newArtwork.completeness_pct = computeCompleteness(newArtwork);
    store.artworks.unshift(newArtwork);
    store.activityLogs.unshift({
      id: `log-${Date.now()}`,
      actor_name: "Meera Deshmukh",
      actor_kind: "user",
      entity_type: "artwork",
      entity_id: newArtwork.id,
      action: `Created artwork ${invNo} — ${newArtwork.title}`,
      at: now,
    });

    return NextResponse.json({ data: newArtwork }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: String(err) } },
      { status: 422 }
    );
  }
}
