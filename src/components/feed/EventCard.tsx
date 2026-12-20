"use client";

import { ChevronRight } from "lucide-react";
import { CATEGORY_COLOR_VAR, CATEGORY_LABEL, type SitrepEvent } from "@/lib/types";
import { CATEGORY_ICON } from "@/lib/category-icons";
import { SeverityChip } from "@/components/ui/SeverityChip";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { cn } from "@/lib/cn";

export function EventCard({
  event,
  active,
  onSelect,
  badges,
  kicker,
}: {
  event: SitrepEvent;
  active?: boolean;
  onSelect: (id: string) => void;
  /** Small chips under the headline (the AI tab shows UPSC tags here). */
  badges?: string[];
  /** Replaces the category label above the headline (the AI tab shows the AI topic). */
  kicker?: string;
}) {
  const colorVar = `var(${CATEGORY_COLOR_VAR[event.category]})`;
  const Icon = CATEGORY_ICON[event.category];

  return (
    <button
      type="button"
      onClick={() => onSelect(event.id)}
      title={CATEGORY_LABEL[event.category]}
      className={cn(
        "group relative flex w-full items-start gap-3 overflow-hidden rounded-xl border border-border bg-gradient-to-br from-surface-2/70 to-surface/40 p-3 pl-4 text-left transition-all duration-200",
        "hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_10px_28px_-14px_var(--card-glow)]",
        active && "border-border-strong from-surface-2 shadow-[0_0_0_1px_var(--card-glow)]",
      )}
      style={{ ["--card-glow" as string]: `color-mix(in oklch, ${colorVar} 60%, transparent)` }}
    >
      <span
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: colorVar }}
        aria-hidden
      />

      <span
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md"
        style={{
          color: colorVar,
          backgroundColor: `color-mix(in oklch, ${colorVar} 14%, transparent)`,
        }}
        aria-hidden
      >
        <Icon className="size-3.5" strokeWidth={1.75} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="mb-1 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-mono text-[10px] tracking-wide text-ink-faint uppercase">
            {kicker ?? CATEGORY_LABEL[event.category]}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <SeverityChip severity={event.severity} />
          </span>
        </span>

        <span className="block text-sm leading-snug font-medium text-ink">
          {event.title}
        </span>

        {badges && badges.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {badges.map((b) => (
              <span
                key={b}
                className="rounded-full border border-accent/30 bg-accent/10 px-1.5 py-px font-mono text-[9px] tracking-wide text-accent"
              >
                {b}
              </span>
            ))}
          </span>
        )}

        <span className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-ink-faint">
          <span className="min-w-0 truncate">{event.country}</span>
          <span aria-hidden>·</span>
          <span className="min-w-0 truncate">{event.source}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0 whitespace-nowrap">
            <TimeAgo iso={event.publishedAt} />
          </span>
        </span>
      </span>

      <ChevronRight
        className="mt-1 size-4 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100"
        aria-hidden
      />
    </button>
  );
}
