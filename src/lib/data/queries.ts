// Shared read queries — used by scripts/agents-run.ts (continent agents)
// AND src/app/api/mcp/route.ts (the MCP tool endpoints), so both always
// see the exact same data shape and filtering rules.
import { and, desc, eq, gte, ilike, ne, or } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { items, situationReports, type ItemRow, type SituationReportRow } from "@/lib/db/schema";
import type { AgentRegion } from "@/lib/agents/regions";
import { RETENTION_DAYS, RETENTION_MS } from "@/lib/retention";
import type { EventCategory, Severity } from "@/lib/types";

// Telegram posts are the gated "OSINT news": public callers (MCP, Stalin for
// a visitor without an OSINT session) never see them. Only the continent
// agents (getRecentItemsForRegion) and unlocked viewers read them.
const publicOnly = (osint?: boolean) => (osint ? undefined : ne(items.sourceType, "telegram"));

export async function getRecentItemsForRegion(region: AgentRegion, hours = 24): Promise<ItemRow[]> {
  const db = getDb();
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  return db
    .select()
    .from(items)
    .where(and(eq(items.agentRegion, region), gte(items.publishedAt, cutoff)))
    .orderBy(desc(items.publishedAt))
    .limit(200);
}

export interface SearchEventsParams {
  query?: string;
  category?: EventCategory;
  region?: AgentRegion;
  country?: string;
  severity?: Severity;
  hours?: number;
  limit?: number;
  /** Include Telegram (OSINT) items: only for an unlocked viewer. */
  osint?: boolean;
}

export async function searchEvents(params: SearchEventsParams): Promise<ItemRow[]> {
  const db = getDb();
  const conditions = [publicOnly(params.osint)];
  if (params.category) conditions.push(eq(items.category, params.category));
  if (params.region) conditions.push(eq(items.agentRegion, params.region));
  if (params.country) conditions.push(eq(items.country, params.country));
  if (params.severity) conditions.push(eq(items.severity, params.severity));
  if (params.hours) conditions.push(gte(items.publishedAt, new Date(Date.now() - params.hours * 60 * 60 * 1000)));
  if (params.query) {
    const q = `%${params.query}%`;
    conditions.push(or(ilike(items.title, q), ilike(items.summary, q)));
  }

  return db
    .select()
    .from(items)
    .where(and(...conditions))
    .orderBy(desc(items.publishedAt))
    .limit(Math.min(params.limit ?? 25, 100));
}

/**
 * Any-keyword match over title/summary in the retention window, ranked by how
 * many distinct keywords each item hits (then recency). For free-text
 * questions — searchEvents' single `query` string would never match a
 * whole natural-language question.
 */
export async function searchByKeywords(keywords: string[], limit = 10, osint = false): Promise<ItemRow[]> {
  if (keywords.length === 0) return [];
  const db = getDb();
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const rows = await db
    .select()
    .from(items)
    .where(
      and(
        gte(items.publishedAt, cutoff),
        publicOnly(osint),
        or(...keywords.flatMap((k) => [ilike(items.title, `%${k}%`), ilike(items.summary, `%${k}%`)])),
      ),
    )
    .orderBy(desc(items.publishedAt))
    .limit(200);

  const score = (row: ItemRow) => {
    const text = `${row.title} ${row.summary}`.toLowerCase();
    return keywords.filter((k) => text.includes(k)).length;
  };
  return rows
    .map((row) => ({ row, s: score(row) }))
    .sort((a, b) => b.s - a.s || b.row.publishedAt.getTime() - a.row.publishedAt.getTime())
    .slice(0, limit)
    .map((x) => x.row);
}

export async function getCountryTimeline(country: string, days = RETENTION_DAYS, osint = false): Promise<ItemRow[]> {
  const db = getDb();
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return db
    .select()
    .from(items)
    .where(and(eq(items.country, country), gte(items.publishedAt, cutoff), publicOnly(osint)))
    .orderBy(desc(items.publishedAt))
    .limit(200);
}

export async function getItemById(id: number, osint = false): Promise<ItemRow | null> {
  const db = getDb();
  const rows = await db.select().from(items).where(and(eq(items.id, id), publicOnly(osint))).limit(1);
  return rows[0] ?? null;
}

export async function getLatestSituationReport(region: AgentRegion): Promise<SituationReportRow | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(situationReports)
    .where(eq(situationReports.region, region))
    .orderBy(desc(situationReports.generatedAt))
    .limit(1);
  return rows[0] ?? null;
}
