// AI Desk tagging — keyword heuristics, same spirit as lib/classify/*.
// Every AI story gets the "ai" tag, one or more "ai:<topic>" sub-filter tags
// and UPSC syllabus tags. Stored in the item's `tags` column, so no schema
// change: the AI tab filters on these tags in the browser.

export type AiTopic = "models" | "policy" | "chips" | "research" | "funding" | "india";

export const AI_TOPICS: { id: AiTopic; label: string }[] = [
  { id: "models", label: "Models & Launches" },
  { id: "policy", label: "Policy & Regulation" },
  { id: "chips", label: "Chips & Compute" },
  { id: "research", label: "Research" },
  { id: "funding", label: "Funding & Business" },
  { id: "india", label: "India AI" },
];

/** Any AI story, from an AI-desk feed or picked out of a general news feed. */
export const AI_TAG = "ai";
/** From a dedicated AI feed: shown only on the AI tab, not the map/feed/agents. */
export const AI_DESK_TAG = "desk:ai";

export const UPSC_TAGS = {
  "upsc:gs3-st": "GS-3 S&T",
  "upsc:gs2-gov": "GS-2 Governance",
  "upsc:gs2-ir": "GS-2 IR",
} as const;

export const aiTopicTag = (t: AiTopic) => `ai:${t}`;

/** Human label for a stored tag, or null for internal tags that shouldn't be shown. */
export function tagLabel(tag: string): string | null {
  if (tag === AI_TAG || tag === AI_DESK_TAG) return null;
  if (tag in UPSC_TAGS) return `UPSC ${UPSC_TAGS[tag as keyof typeof UPSC_TAGS]}`;
  const topic = AI_TOPICS.find((t) => aiTopicTag(t.id) === tag);
  return topic ? `AI · ${topic.label}` : tag;
}

function wordRegex(terms: string[], flags: string) {
  const alt = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, flags);
}

// Unambiguous AI terms — safe to scan general news with (a headline saying
// just "AI" may be Air India's flight code, so the bare word is not here).
const STRONG = wordRegex(
  [
    "artificial intelligence", "generative AI", "GenAI", "AI model", "AI models", "AI chip", "AI chips",
    "AI safety", "AI regulation", "AI Act", "AI mission", "IndiaAI", "AI startup", "AI startups",
    "AI agent", "AI agents", "AI chatbot", "AI governance", "AI policy", "AI data centre", "AI data center",
    "LLM", "LLMs", "large language model", "large language models", "machine learning", "deep learning",
    "neural network", "ChatGPT", "OpenAI", "Anthropic", "DeepMind", "Gemini AI", "Copilot", "deepfake",
    "deepfakes", "Sarvam AI", "Krutrim", "Hugging Face", "Mistral AI", "xAI", "Grok",
  ],
  "iu",
);
// Also accepted from tech-only feeds (Hacker News, Inc42, NVIDIA), where a
// bare "AI" really does mean artificial intelligence.
const LOOSE = wordRegex(["AI", "A.I.", "GPU", "GPUs", "Nvidia", "Gemini", "Claude", "Llama", "agentic"], "u");

export function isAiText(text: string, mode: "strict" | "loose"): boolean {
  return STRONG.test(text) || (mode === "loose" && LOOSE.test(text));
}

const TOPIC_TERMS: Record<Exclude<AiTopic, "india">, string[]> = {
  models: [
    "launch", "launches", "launched", "release", "releases", "released", "unveil", "unveils", "unveiled",
    "introduces", "introducing", "rolls out", "rolling out", "new model", "open-source", "open source",
    "open-weight", "open weights", "GPT", "Gemini", "Claude", "Llama", "chatbot", "assistant", "agent",
    "agents", "multimodal", "app", "feature", "update", "preview", "available",
  ],
  policy: [
    "regulation", "regulations", "regulator", "regulators", "regulate", "law", "laws", "bill", "act",
    "policy", "policies", "ban", "bans", "lawsuit", "sues", "sued", "court", "copyright", "governance",
    "guidelines", "framework", "ministry", "government", "minister", "parliament", "senate", "congress",
    "executive order", "privacy", "antitrust", "FTC", "EU", "MeitY", "safety institute", "rules",
    "compliance", "deepfake", "deepfakes", "election", "oversight", "ethics",
  ],
  chips: [
    "chip", "chips", "GPU", "GPUs", "semiconductor", "semiconductors", "Nvidia", "TSMC", "AMD", "Intel",
    "data centre", "data center", "data centres", "data centers", "datacenter", "compute", "export control",
    "export controls", "foundry", "fab", "Blackwell", "H100", "H200", "accelerator", "supercomputer",
    "power grid", "electricity", "Qualcomm", "Arm", "HBM",
  ],
  research: [
    "paper", "research", "researchers", "study", "studies", "benchmark", "benchmarks", "arXiv", "dataset",
    "breakthrough", "scientists", "we propose", "we present", "experiments", "theorem", "evaluation",
  ],
  funding: [
    "funding", "raises", "raised", "valuation", "Series A", "Series B", "Series C", "seed round",
    "investment", "invests", "investors", "IPO", "acquisition", "acquires", "acquired", "startup",
    "startups", "revenue", "deal", "billion", "layoffs", "shares", "stock", "market", "earnings", "unicorn",
  ],
};
const TOPIC_PATTERNS = Object.fromEntries(
  Object.entries(TOPIC_TERMS).map(([k, terms]) => [k, terms.map((t) => wordRegex([t], "iu"))]),
) as Record<Exclude<AiTopic, "india">, RegExp[]>;

const INDIA = wordRegex(
  [
    "India", "Indian", "IndiaAI", "MeitY", "Bharat", "Bengaluru", "Bangalore", "Hyderabad", "Delhi",
    "Mumbai", "Chennai", "Pune", "Reliance", "Jio", "Tata", "Infosys", "Wipro", "HCLTech", "Sarvam",
    "Krutrim", "Ola", "NITI Aayog", "Modi", "Vaishnaw",
  ],
  "u",
);
const INTERNATIONAL = wordRegex(
  [
    "export control", "export controls", "sanctions", "China", "Chinese", "US-China", "treaty", "summit",
    "G7", "G20", "United Nations", "UN", "bilateral", "global partnership", "GPAI", "geopolitics",
    "Quad", "BRICS", "international",
  ],
  "u",
);

/**
 * Tags for one AI story. `topic` fixes the topic (e.g. "research" for arXiv);
 * `defaultTopic` is used when topic words are weak; `india` forces the India
 * AI tag (Indian outlets).
 */
export function aiTags(
  text: string,
  opts: { country?: string | null; topic?: AiTopic; defaultTopic?: AiTopic; india?: boolean } = {},
): string[] {
  const topics = new Set<AiTopic>();
  let best: AiTopic | null = null;
  let bestScore = 0;
  for (const [topic, patterns] of Object.entries(TOPIC_PATTERNS) as [Exclude<AiTopic, "india">, RegExp[]][]) {
    const score = patterns.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }
  if (opts.topic) topics.add(opts.topic);
  else topics.add(opts.defaultTopic && bestScore < 2 ? opts.defaultTopic : (best ?? opts.defaultTopic ?? "models"));
  if (opts.india || opts.country === "India" || INDIA.test(text)) topics.add("india");

  const tags = [AI_TAG, ...[...topics].map(aiTopicTag), "upsc:gs3-st"];
  if (topics.has("policy")) tags.push("upsc:gs2-gov");
  if (INTERNATIONAL.test(text)) tags.push("upsc:gs2-ir");
  return tags;
}
