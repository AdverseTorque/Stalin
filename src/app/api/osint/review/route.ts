// The owner's review page for one OSINT request, opened from the signed link
// in the notification email. GET only shows it (mail scanners prefetch
// links); approving / revoking needs the button, i.e. a POST.
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { osintAccess, type OsintAccessRow } from "@/lib/db/schema";
import { adminSigValid, escapeHtml, generateCode, hashCode, osintSecret } from "@/lib/osint/core";

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};

function page(body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SITREP · OSINT review</title><style>
body{margin:0;background:#0a1022;color:#e7ecf6;font:15px/1.55 system-ui,sans-serif;padding:24px 16px}
main{max-width:520px;margin:0 auto;background:#111a30;border:1px solid #ffffff22;border-radius:16px;padding:20px}
h1{font-size:18px;margin:0 0 12px}.muted{color:#9aa8c4}.tag{display:inline-block;padding:2px 8px;border-radius:99px;border:1px solid #38bdf8;color:#38bdf8;font-size:12px}
button,.btn{display:inline-block;margin:6px 6px 0 0;padding:10px 16px;border-radius:10px;border:0;font:inherit;cursor:pointer;text-decoration:none}
.go{background:#38bdf8;color:#0a1022;font-weight:600}.stop{background:#ef444433;color:#fca5a5}
.code{font:600 28px ui-monospace,monospace;letter-spacing:.12em;background:#0a1022;border:1px dashed #38bdf8;border-radius:12px;padding:14px;text-align:center;margin:12px 0}
</style></head><body><main>${body}</main></body></html>`,
    { status, headers: HEADERS },
  );
}

async function load(request: Request) {
  const secret = osintSecret();
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id"));
  const sig = url.searchParams.get("sig") ?? "";
  if (!secret || !Number.isInteger(id) || !adminSigValid(secret, id, sig)) return null;
  const [row] = await getDb().select().from(osintAccess).where(eq(osintAccess.id, id)).limit(1);
  return row ? { secret, row } : null;
}

function details(row: OsintAccessRow) {
  return `<p><span class="tag">${escapeHtml(row.status)}</span></p>
<p><b>${escapeHtml(row.name)}</b><br><span class="muted">${escapeHtml(row.email)}</span></p>
<p class="muted">${escapeHtml(row.reason || "No reason given.")}</p>
<p class="muted" style="font-size:12px">Asked ${row.createdAt.toUTCString()}${row.lastLoginAt ? ` · last unlocked ${row.lastLoginAt.toUTCString()}` : ""}</p>`;
}

export async function GET(request: Request) {
  const found = await load(request);
  if (!found) return page("<h1>Link not valid</h1>", 404);
  const { row } = found;
  const approve = row.status === "approved" ? "Issue a new code" : "Approve and get a code";
  return page(`<h1>OSINT access request</h1>${details(row)}
<form method="post"><button class="go" name="action" value="approve">${approve}</button>
${row.status === "approved" ? `<button class="stop" name="action" value="revoke">Revoke access</button>` : ""}</form>
${row.status === "approved" ? `<p class="muted" style="font-size:12px">A new code replaces the old one and signs them out everywhere.</p>` : ""}`);
}

export async function POST(request: Request) {
  const found = await load(request);
  if (!found) return page("<h1>Link not valid</h1>", 404);
  const { secret, row } = found;
  const action = (await request.formData().catch(() => null))?.get("action");
  const db = getDb();

  if (action === "revoke") {
    await db.update(osintAccess).set({ status: "revoked", codeHash: null }).where(eq(osintAccess.id, row.id));
    return page(`<h1>Access revoked</h1><p>${escapeHtml(row.name)} can no longer open OSINT news. Their sessions ended.</p>`);
  }
  if (action !== "approve") return page("<h1>Unknown action</h1>", 400);

  const code = generateCode();
  await db
    .update(osintAccess)
    .set({ status: "approved", codeHash: hashCode(secret, row.email, code), approvedAt: new Date(), failedAttempts: 0, lockedUntil: null })
    .where(eq(osintAccess.id, row.id));

  const mail = `mailto:${encodeURIComponent(row.email)}?subject=${encodeURIComponent("Your SITREP OSINT access code")}&body=${encodeURIComponent(
    `Hi ${row.name},\n\nYour code for OSINT news on SITREP is: ${code}\n\nOpen the Feed, choose the OSINT tab, pick "I have a code" and enter this email (${row.email}) with the code. It only works with this email address, so please don't share it.\n`,
  )}`;
  return page(`<h1>Approved ✓</h1><p>Send this code to <b>${escapeHtml(row.name)}</b> (${escapeHtml(row.email)}). It works only with their email.</p>
<div class="code">${code}</div>
<a class="btn go" href="${mail}">Email it to them</a>
<p class="muted" style="font-size:12px">The code is shown only once and is not stored, only its hash. Lost it? Open the review link again and issue a new one.</p>`);
}
