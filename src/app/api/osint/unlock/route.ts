import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { osintAccess } from "@/lib/db/schema";
import { codeMatches, normalizeEmail, OSINT_COOKIE, osintSecret, SESSION_DAYS, signSession } from "@/lib/osint/core";

const Body = z.object({ email: z.email().max(120), code: z.string().max(20) });

const MAX_FAILS = 5;
const LOCK_MS = 30 * 60_000;
const WRONG = Response.json({ error: "That email and code don't match." }, { status: 401 });

export async function POST(request: Request) {
  const secret = osintSecret();
  if (!secret) return Response.json({ error: "OSINT access isn't open yet." }, { status: 503 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter your email and the code." }, { status: 400 });

  const email = normalizeEmail(parsed.data.email);
  const db = getDb();
  const [row] = await db.select().from(osintAccess).where(eq(osintAccess.email, email)).limit(1);
  if (!row || row.status !== "approved" || !row.codeHash) return WRONG;
  if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
    return Response.json({ error: "Too many wrong tries. Wait 30 minutes and try again." }, { status: 429 });
  }

  if (!codeMatches(secret, email, parsed.data.code, row.codeHash)) {
    const fails = row.failedAttempts + 1;
    await db
      .update(osintAccess)
      .set(fails >= MAX_FAILS ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedAttempts: fails })
      .where(eq(osintAccess.id, row.id));
    return WRONG;
  }

  await db
    .update(osintAccess)
    .set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(osintAccess.id, row.id));
  (await cookies()).set(OSINT_COOKIE, signSession(secret, row.id, row.codeHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return Response.json({ ok: true, name: row.name });
}
