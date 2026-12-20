// "World in Pictures": the lead photos of the biggest recent stories, one per
// country, refreshed by every hourly ingest. Public (no Telegram), so it can
// sit in the CDN for a few minutes.
import { connection } from "next/server";
import { and, desc, gte, isNotNull, ne } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { items } from "@/lib/db/schema";
import { UNPLACED_COUNTRY } from "@/lib/sources/place";
import { SEVERITY_ORDER, type Severity } from "@/lib/types";

export interface WorldPhoto {
  id: string;
  title: string;
  country: string;
  source: string;
  url: string;
  imageUrl: string;
  publishedAt: string;
  severity: Severity;
}

const WINDOW_MS = 36 * 3_600_000;
const COUNT = 9;

export async function GET() {
  await connection();
  try {
    const rows = await getDb()
      .select({
        id: items.id,
        title: items.title,
        country: items.country,
        source: items.source,
        url: items.url,
        imageUrl: items.imageUrl,
        publishedAt: items.publishedAt,
        severity: items.severity,
      })
      .from(items)
      .where(
        and(
          isNotNull(items.imageUrl),
          ne(items.sourceType, "telegram"),
          gte(items.publishedAt, new Date(Date.now() - WINDOW_MS)),
        ),
      )
      .orderBy(desc(items.publishedAt))
      .limit(400);

    // Severity first, then freshness (a critical story from 30h ago still
    // beats a routine one from 10 minutes ago); one photo per country.
    const now = Date.now();
    const score = (r: (typeof rows)[number]) =>
      SEVERITY_ORDER[r.severity as Severity] * 10 - (now - r.publishedAt.getTime()) / 3_600_000 / 6;
    const seen = new Set<string>();
    const photos: WorldPhoto[] = [];
    for (const r of [...rows].sort((a, b) => score(b) - score(a))) {
      const key = r.country === UNPLACED_COUNTRY ? `id:${r.id}` : r.country;
      if (seen.has(key) || !r.imageUrl) continue;
      seen.add(key);
      photos.push({
        id: String(r.id),
        title: r.title,
        country: r.country,
        source: r.source,
        url: r.url,
        imageUrl: r.imageUrl,
        publishedAt: r.publishedAt.toISOString(),
        severity: r.severity as Severity,
      });
      if (photos.length === COUNT) break;
    }
    return Response.json(
      { photos },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3000" } },
    );
  } catch (err) {
    console.error("GET /api/photos failed:", err);
    return Response.json({ photos: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
