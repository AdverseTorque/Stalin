"use client";

import { memo, useMemo, useState } from "react";
import { BrainCircuit } from "lucide-react";
import { AI_TOPICS, UPSC_TAGS, aiTopicTag, type AiTopic } from "@/lib/ai/topics";
import type { SitrepEvent } from "@/lib/types";
import { EventCard } from "@/components/feed/EventCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { FeedCardSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

const PAGE_SIZE = 100;

const upscBadges = (e: SitrepEvent) =>
  e.tags.filter((t): t is keyof typeof UPSC_TAGS => t in UPSC_TAGS).map((t) => UPSC_TAGS[t]);

const topicKicker = (e: SitrepEvent) =>
  AI_TOPICS.filter(({ id }) => e.tags.includes(aiTopicTag(id)))
    .map(({ label }) => label)
    .join(" · ") || "AI";

/**
 * The AI tab: AI news from the dedicated AI feeds plus AI stories picked out
 * of the general outlets (lib/ai/topics.ts). Follows the time-window filter
 * only — the category/severity/country filters are about world news.
 */
function AiPanelImpl({
  events,
  selectedEventId,
  onSelect,
  loading = false,
  error = null,
  onRetry,
}: {
  /** AI-tagged items, already restricted to the active time window. */
  events: SitrepEvent[];
  selectedEventId: string | null;
  onSelect: (id: string) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  const [topic, setTopic] = useState<AiTopic | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const sorted = useMemo(
    () =>
      [...events].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
    [events],
  );
  const counts = useMemo(() => {
    const c = {} as Record<AiTopic, number>;
    for (const { id } of AI_TOPICS) c[id] = 0;
    for (const e of events) for (const { id } of AI_TOPICS) if (e.tags.includes(aiTopicTag(id))) c[id]++;
    return c;
  }, [events]);
  const shown = topic ? sorted.filter((e) => e.tags.includes(aiTopicTag(topic))) : sorted;

  const chip = (id: AiTopic | null, label: string, count: number) => (
    <button
      key={id ?? "all"}
      type="button"
      onClick={() => {
        setTopic(id);
        setVisibleCount(PAGE_SIZE);
      }}
      aria-pressed={topic === id}
      className={cn(
        "flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] tracking-wide whitespace-nowrap uppercase transition-colors",
        topic === id
          ? "border-accent/50 bg-accent/15 text-accent"
          : "border-border text-ink-faint hover:border-border-strong hover:text-ink",
      )}
    >
      {label}
      <span className="text-ink-faint">{count}</span>
    </button>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-mono text-xs tracking-widest text-ink-muted uppercase">
          <BrainCircuit className="size-3.5 text-accent" aria-hidden />
          AI Desk
        </h2>
        <span className="font-mono text-[10px] text-ink-faint">{shown.length} items</span>
      </div>

      {/* Scrolls sideways inside itself on phones — never the whole page. */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-border p-2 [scrollbar-width:none]" aria-label="AI topics">
        {chip(null, "All", events.length)}
        {AI_TOPICS.map(({ id, label }) => chip(id, label, counts[id]))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {error ? (
          <ErrorState onRetry={onRetry} />
        ) : loading ? (
          <div className="space-y-1.5 p-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <FeedCardSkeleton key={i} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={BrainCircuit}
            title="No AI stories here yet"
            description="Try another topic or a wider time window in Filters. AI feeds refresh every hour."
          />
        ) : (
          <div className="space-y-1.5 p-2">
            {shown.slice(0, visibleCount).map((event) => (
              <EventCard
                key={event.id}
                event={event}
                active={event.id === selectedEventId}
                onSelect={onSelect}
                badges={upscBadges(event)}
                kicker={topicKicker(event)}
              />
            ))}
            {shown.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="w-full rounded-lg border border-border py-2.5 font-mono text-[11px] text-ink-muted transition-colors hover:border-border-strong hover:text-ink"
              >
                Show more ({shown.length - visibleCount} remaining)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// memo: AppShell re-renders on every streamed Stalin token.
export const AiPanel = memo(AiPanelImpl);
