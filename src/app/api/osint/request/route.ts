import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { osintAccess } from "@/lib/db/schema";
import { adminSig, clientIp, escapeHtml, hashIp, normalizeEmail, osintSecret } from "@/lib/osint/core";
import { mailOwner } from "@/lib/osint/mail";

const Body = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().max(120),
  reason: z.string().trim().max(300).default(""),
  /** Honeypot: hidden from people, filled in by bots. */
  website: z.string().max(0).optional(),
});

const PER_IP_PER_HOUR = 3;
const OWNER_MAILS_PER_HOUR = 20;
const RENOTIFY_AFTER_MS = 12 * 3_600_000;

// Same reply whatever happened, so the form can't be used to find out who
// already has access.
const OK = Response.json({ ok: true, message: "Request sent. The site owner will send you a code." });

export async function POST(request: Request) {
  const secret = osintSecret();
  if (!secret) return Response.json({ error: "OSINT access isn't open yet." }, { status: 503 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please give your name and a valid email." }, { status: 400 });
  const { name, reason } = parsed.data;
  const email = normalizeEmail(parsed.data.email);

  const db = getDb();
  const ipHash = hashIp(secret, clientIp(request));
  const hourAgo = new Date(Date.now() - 3_600_000);

  const [{ n: fromIp }] = await db
    .select({ n: count() })
    .from(osintAccess)
    .where(and(eq(osintAccess.requestIpHash, ipHash), gte(osintAccess.createdAt, hourAgo)));
  if (fromIp >= PER_IP_PER_HOUR) {
    return Response.json({ error: "Too many requests from this network. Try again later." }, { status: 429 });
  }

  const [existing] = await db.select().from(osintAccess).where(eq(osintAccess.email, email)).limit(1);
  if (existing?.status === "approved") return OK; // already has a code
  if (existing?.notifiedAt && Date.now() - existing.notifiedAt.getTime() < RENOTIFY_AFTER_MS) return OK;

  const [row] = existing
    ? await db
        .update(osintAccess)
        .set({ name, reason, status: "pending", requestIpHash: ipHash, createdAt: new Date() })
        .where(eq(osintAccess.id, existing.id))
        .returning()
    : await db.insert(osintAccess).values({ email, name, reason, requestIpHash: ipHash }).returning();

  const [{ n: mailed }] = await db
    .select({ n: count() })
    .from(osintAccess)
    .where(gte(osintAccess.notifiedAt, hourAgo));
  if (mailed >= OWNER_MAILS_PER_HOUR) return OK; // stored; visible from the next mail's review page

  const origin = process.env.SITE_URL || new URL(request.url).origin;
  const link = `${origin}/api/osint/review?id=${row.id}&sig=${adminSig(secret, row.id)}`;
  const sent = await mailOwner(
    `SITREP: OSINT access request from ${name}`,
    `<div style="font-family:system-ui,sans-serif;line-height:1.5">
      <h2 style="margin:0 0 8px">OSINT access request</h2>
      <p><b>Name:</b> ${escapeHtml(name)}<br><b>Email:</b> ${escapeHtml(email)}<br>
      <b>Reason:</b> ${escapeHtml(reason || "(none given)")}${existing?.status === "revoked" ? "<br><b>Note:</b> this person's access was revoked before." : ""}</p>
      <p><a href="${link}" style="display:inline-block;background:#0ea5e9;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Review request</a></p>
      <p style="color:#666;font-size:12px">On the review page you can approve (you get a code to send them) or ignore it.</p>
    </div>`,
  );
  if (sent) await db.update(osintAccess).set({ notifiedAt: new Date() }).where(eq(osintAccess.id, row.id));
  return OK;
}
