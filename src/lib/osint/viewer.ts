// Who is looking at OSINT right now — read from the session cookie and
// re-checked against the database on every call.
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { osintAccess } from "@/lib/db/schema";
import { OSINT_COOKIE, osintSecret, readSession } from "@/lib/osint/core";

export interface OsintViewer {
  id: number;
  name: string;
  email: string;
}

export async function getOsintViewer(): Promise<OsintViewer | null> {
  const secret = osintSecret();
  if (!secret) return null;
  const session = readSession(secret, (await cookies()).get(OSINT_COOKIE)?.value);
  if (!session) return null;
  try {
    const [row] = await getDb().select().from(osintAccess).where(eq(osintAccess.id, session.id)).limit(1);
    if (!row || row.status !== "approved" || !row.codeHash || row.codeHash.slice(0, 12) !== session.v) return null;
    return { id: row.id, name: row.name, email: row.email };
  } catch {
    return null; // DB down: fail closed
  }
}
