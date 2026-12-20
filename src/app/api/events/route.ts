import { connection, NextResponse } from "next/server";
import { and, desc, gte, ne } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { items, type ItemRow } from "@/lib/db/schema";
import { MOCK_EVENTS } from "@/lib/mock/events";
import { getOsintViewer } from "@/lib/osint/viewer";
import { RETENTION_MS } from "@/lib/retention";
import type { SourceType } from "@/lib/sources/types";
import type { EventCategory, Severity, SitrepEvent } from "@/lib/types";

// `export const dynamic = "force-dynamic"` is disallowed alongside
// cacheComponents (build error if present). The replacement, `connection()`,
// is needed here specifically because getDb() can throw *before* any actual
// network call (when DATABASE_URL is unset) — which completes during
// prerendering and would otherwise let Next statically freeze the
// mock-data fallback as this route's permanent response. See
// node_modules/next/dist/docs/.../functions/connection.md.
// ~4,500 items per 2-day window at the current source mix (Telegram is ~40%);
// headroom above that. ~600 bytes/item, so ~0.8 MB gzipped at the cap.
const MAX_EVENTS = 6000;

export async function GET() {
  await connection();
  // Telegram posts are "OSINT news": only sent to a viewer with an approved
  // OSINT session (src/lib/osint). Filtering here, not in the browser, is what
  // actually keeps them private.
  const osint = (await getOsintViewer()) !== null;
  try {
    const db = getDb();
    const cutoff = new Date(Date.now() - RETENTION_MS);
    const rows = await db
      .select()
      .from(items)
      .where(and(gte(items.publishedAt, cutoff), osint ? undefined : ne(items.sourceType, "telegram")))
      .orderBy(desc(items.publishedAt))
      // Newest first. 500 was hiding most of the window once 25+ sources were
      // ingesting (~1,200 items per run at first). The feed paginates on the
      // client, so this caps payload size, not what's rendered.
      .limit(MAX_EVENTS);

    if (rows.length === 0) {
      // DB is reachable but empty — most likely ingestion hasn't run yet.
      // Serve mock data so the dashboard is never blank while that's true.
      return NextResponse.json({
        events: MOCK_EVENTS,
        source: "mock" as const,
        reason: "no-data-yet",
      });
    }

    return NextResponse.json(
      { events: rows.map(rowToEvent), source: "live" as const },
      // Differs per viewer (OSINT or not): never store in a shared cache.
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    // No DATABASE_URL configured yet, or the DB is temporarily unreachable —
    // the brief is explicit that one failing source must never produce a
    // blank/broken screen, so this falls back to mock data instead of 500ing.
    console.error("GET /api/events falling back to mock data:", err);
    return NextResponse.json({
      events: MOCK_EVENTS,
      source: "mock" as const,
      reason: "db-unavailable",
    });
  }
}

function rowToEvent(row: ItemRow): SitrepEvent {
  return {
    id: String(row.id),
    title: row.title,
    summary: row.summary,
    source: row.source,
    sourceType: row.sourceType as SourceType,
    url: row.url,
    publishedAt: row.publishedAt.toISOString(),
    // Rows stored before "ai" became a category still carry the "ai" tag.
    category: (row.tags.includes("ai") ? "ai" : row.category) as EventCategory,
    severity: row.severity as Severity,
    lat: row.lat,
    lng: row.lng,
    country: row.country,
    continent: row.continent,
    tags: row.tags,
  };
}
