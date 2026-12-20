import Parser from "rss-parser";
import { AI_DESK_TAG, AI_TAG, aiTags, isAiText, type AiTopic } from "@/lib/ai/topics";
import { classifyCategory } from "@/lib/classify/category";
import { classifySeverityFromText } from "@/lib/classify/severity";
import { placeFromText } from "@/lib/sources/place";
import { isOffTopic } from "@/lib/sources/relevance";
import { firstImgSrc, htmlToText, parsePublished, safeImageUrl } from "@/lib/sources/text";
import type { NormalizedItem, SourceAdapter } from "@/lib/sources/types";

// No `timeout` option needed — fetch() below is given its own AbortSignal,
// and parseString() just parses text we already have in hand.
type MediaNode = { $?: { url?: string; medium?: string; type?: string; width?: string } };
type FeedItem = {
  mediaContent?: MediaNode[];
  mediaThumbnail?: MediaNode[];
  contentEncoded?: string;
};
const parser = new Parser<Record<string, unknown>, FeedItem>({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "contentEncoded"],
    ],
  },
});

/** Lead photo from media:content (largest image), media:thumbnail, an image enclosure, or the body HTML. */
function feedImage(entry: Parser.Item & FeedItem): string | null {
  const images = (entry.mediaContent ?? [])
    .map((m) => m.$)
    .filter((a) => a?.url && (a.medium === "image" || a.type?.startsWith("image/") || (!a.medium && !a.type)))
    .sort((a, b) => Number(b?.width ?? 0) - Number(a?.width ?? 0));
  const enclosure = entry.enclosure?.type?.startsWith("image/") ? entry.enclosure.url : undefined;
  return (
    safeImageUrl(images[0]?.url) ??
    safeImageUrl(entry.mediaThumbnail?.[0]?.$?.url) ??
    safeImageUrl(enclosure) ??
    firstImgSrc(entry.contentEncoded ?? entry.content)
  );
}

export interface RssSourceConfig {
  /** Unique per feed — also the key for per-source health in the `sources` table. */
  name: string;
  /** Publisher name shown on items, when several feeds share one publisher ("The Hindu" for National + International). */
  publisher?: string;
  feedUrl: string;
  homepageUrl: string;
  termsUrl: string;
  /** Used only when the text names no country (e.g. PIB is always about India). */
  defaultCountry?: string;
  /**
   * A dedicated AI feed: items are tagged for the AI tab and kept off the
   * map/feed/agents. `filter: "loose"` keeps only AI items, for tech feeds
   * that also carry other news (Hacker News, Inc42, NVIDIA).
   */
  aiDesk?: { filter?: "loose"; topic?: AiTopic; defaultTopic?: AiTopic; india?: boolean };
  /** Keep at most this many items per run (arXiv lists hundreds a day). */
  maxItems?: number;
}

export function createRssAdapter(config: RssSourceConfig): SourceAdapter {
  return {
    name: config.name,
    type: "rss",
    homepageUrl: config.homepageUrl,
    termsUrl: config.termsUrl,
    enabled: () => true,
    async fetch(): Promise<NormalizedItem[]> {
      // Fetch + decode ourselves rather than parser.parseURL() — some
      // feeds (PIB in particular) don't declare charset=utf-8 correctly in
      // their Content-Type header, and rss-parser's own HTTP layer decoded
      // UTF-8 bytes as Latin-1 for that feed, producing mojibake. The
      // WHATWG fetch Response.text() API does correct charset handling
      // (defaults to UTF-8 per spec), so decoding happens here instead.
      const res = await fetch(config.feedUrl, {
        signal: AbortSignal.timeout(15_000),
        headers: { "User-Agent": "SITREP/0.1 (+https://github.com/AdverseTorque/Stalin)" },
      });
      if (!res.ok) throw new Error(`${config.name} RSS returned ${res.status}`);
      const feed = await parser.parseString(await res.text());
      const items: NormalizedItem[] = [];

      for (const entry of feed.items) {
        const title = entry.title ? htmlToText(entry.title) : "";
        const url = entry.link?.trim();
        if (!title || !url) continue;

        const summary = htmlToText(entry.contentSnippet ?? entry.content ?? "").slice(0, 400);
        const text = `${title} ${summary}`;
        // Every item is kept, placed or not — see lib/sources/place.ts.
        if (isOffTopic(text)) continue; // sport/entertainment/lifestyle — see lib/sources/relevance.ts
        const place = placeFromText(text, config.defaultCountry);

        // AI Desk: dedicated feeds are tagged wholesale; general news feeds
        // contribute only stories that unambiguously mention AI.
        let tags: string[] = [];
        const desk = config.aiDesk;
        if (desk) {
          if (desk.filter && !isAiText(text, desk.filter)) continue;
          tags = [AI_DESK_TAG, ...aiTags(text, { ...desk, country: place.country })];
        } else if (isAiText(text, "strict")) {
          tags = aiTags(text, { country: place.country });
        }

        items.push({
          source: config.publisher ?? config.name,
          sourceType: "rss",
          title,
          summary: summary || title,
          url,
          publishedAt: parsePublished(entry.isoDate) ?? new Date(),
          category: tags.includes(AI_TAG) ? "ai" : classifyCategory(text, place.country),
          severity: classifySeverityFromText(text),
          ...place,
          tags,
          imageUrl: feedImage(entry),
        });
        if (config.maxItems && items.length >= config.maxItems) break;
      }

      return items;
    },
  };
}
