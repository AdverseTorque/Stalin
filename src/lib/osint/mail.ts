// Owner notifications via Resend's HTTP API (no SDK dependency). With
// Resend's shared test sender, mail can only go to the address the Resend
// account was opened with, which is exactly the owner, so no domain setup
// is needed. Returns false (never throws) when mail isn't configured.
export async function mailOwner(subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.OSINT_OWNER_EMAIL;
  if (!key || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.OSINT_MAIL_FROM || "SITREP <onboarding@resend.dev>",
        to: [to],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Resend mail failed:", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (err) {
    console.error("Resend mail failed:", err);
    return false;
  }
}
