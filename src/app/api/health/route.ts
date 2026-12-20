// Health check for uptime monitors (e.g. cron-job.org or UptimeRobot):
// 200 "ok" when the database answers and news is fresh, 503 otherwise.
// Reports counts and ages only, never secrets or error details.
import { connection } from "next/server";
import { count, isNotNull, max } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { items, sources } from "@/lib/db/schema";

const STALE_AFTER_MIN = 3 * 60; // ingest runs hourly; three missed runs = unhealthy

export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    const db = getDb();
    const [[latest], [failing]] = await Promise.all([
      db.select({ at: max(items.createdAt) }).from(items),
      db.select({ n: count() }).from(sources).where(isNotNull(sources.lastError)),
    ]);
    const ageMin = latest?.at ? Math.round((Date.now() - new Date(latest.at).getTime()) / 60_000) : null;
    const fresh = ageMin !== null && ageMin <= STALE_AFTER_MIN;
    return Response.json(
      {
        status: fresh ? "ok" : "stale",
        database: "up",
        lastIngestMinutesAgo: ageMin,
        failingSources: failing?.n ?? 0,
        stalin: Boolean(process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY),
        osint: Boolean(process.env.OSINT_SECRET),
      },
      { status: fresh ? 200 : 503, headers },
    );
  } catch {
    return Response.json({ status: "down", database: "unreachable" }, { status: 503, headers });
  }
}
