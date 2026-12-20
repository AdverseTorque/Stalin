// OSINT (Telegram) access control. Server-only.
//
// Who is who: a visitor asks for access with their name + email. The site
// owner gets an email with a signed "review" link and, on approving, a code
// that only works together with that email. The visitor unlocks with
// email + code and gets a signed, httpOnly session cookie. Every request
// re-checks the person's row, so revoking (or issuing a new code) cuts off
// existing sessions at once.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OSINT_COOKIE = "sitrep_osint";
export const SESSION_DAYS = 30;

/** Unset = the OSINT gate stays locked for everyone and requests are refused. */
export function osintSecret(): string | null {
  const s = process.env.OSINT_SECRET;
  return s && s.length >= 32 ? s : null;
}

function hmac(secret: string, data: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// No 0/O, 1/I/L: codes get read out over the phone or copied from a chat.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** e.g. "K7QM-2XRP" — ~40 bits, and guessing is capped by the attempt lockout. */
export function generateCode(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** The code is only stored as this hash, bound to the email it was issued for. */
export function hashCode(secret: string, email: string, code: string): string {
  return hmac(secret, `code:${normalizeEmail(email)}:${normalizeCode(code)}`);
}

export function codeMatches(secret: string, email: string, code: string, stored: string): boolean {
  return safeEqual(hashCode(secret, email, code), stored);
}

/** Signature for the owner's review link (approve / revoke one request). */
export function adminSig(secret: string, id: number): string {
  return hmac(secret, `admin:${id}`);
}

export function adminSigValid(secret: string, id: number, sig: string): boolean {
  return safeEqual(adminSig(secret, id), sig);
}

export function hashIp(secret: string, ip: string): string {
  return hmac(secret, `ip:${ip}`).slice(0, 22);
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

interface SessionPayload {
  id: number;
  /** First chars of the current code hash: a new code or a revoke ends old sessions. */
  v: string;
  exp: number;
}

export function signSession(secret: string, id: number, codeHash: string): string {
  const payload: SessionPayload = { id, v: codeHash.slice(0, 12), exp: Date.now() + SESSION_DAYS * 86_400_000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(secret, `session:${body}`)}`;
}

export function readSession(secret: string, token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(hmac(secret, `session:${body}`), sig)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    return typeof p.id === "number" && typeof p.v === "string" && p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
