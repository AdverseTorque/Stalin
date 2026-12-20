// Shared text clean-up for everything ingested from feeds/APIs/pages.

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  ndash: "–", mdash: "—", hellip: "…",
};

export function decodeHtmlEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

// Block-level tags separate words; inline tags (<b>, <a>, <i>…) don't —
// turning every tag into a space produced "Editor ." from "<b>Editor</b>.".
const BLOCK_TAG = /<\/?(?:br|p|div|li|ul|ol|tr|td|th|h[1-6]|blockquote|section|article)\b[^>]*>/gi;

/** HTML -> single-line plain text (tags stripped, entities decoded, whitespace collapsed). */
export function htmlToText(html: string): string {
  return decodeHtmlEntities(html.replace(BLOCK_TAG, " ").replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses a feed/API date. Returns null for missing or unparseable dates
 * (callers decide the fallback), and clamps dates in the future — a few
 * feeds publish timezone-mangled timestamps hours ahead, which would pin
 * them to the top of the feed indefinitely.
 */
export function parsePublished(raw: string | undefined | null, now = Date.now()): Date | null {
  if (!raw) return null;
  const t = new Date(raw).getTime();
  if (!Number.isFinite(t)) return null;
  return new Date(Math.min(t, now));
}

/**
 * A feed-supplied photo URL, or null when it isn't safe to show: https only
 * (no mixed content, no javascript:/data: tricks), sane length, and not an
 * obvious tracking pixel or logo. Photos are hot-linked, never stored.
 */
export function safeImageUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const s = decodeHtmlEntities(raw.trim());
  if (s.length > 1000) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  if (/(pixel|spacer|logo|favicon|1x1|blank)\b/i.test(u.pathname)) return null;
  return u.toString();
}

/** First <img src="…"> in an HTML fragment (many feeds embed the lead photo in the body). */
export function firstImgSrc(html: string | undefined | null): string | null {
  const m = html?.match(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  return m ? safeImageUrl(m[1]) : null;
}
