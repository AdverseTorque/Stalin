"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Clock, Sun, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { TIME_WINDOW_MS, type SitrepEvent, type TimeWindow } from "@/lib/types";

export const TIME_WINDOW_KEY = "sitrep:time-window";

const OPTIONS: { id: TimeWindow; title: string; hint: string; icon: LucideIcon }[] = [
  { id: "1h", title: "Last hour", hint: "Breaking news only", icon: Clock },
  { id: "24h", title: "Last 24 hours", hint: "Today's picture", icon: Sun },
  { id: "2d", title: "Last 2 days", hint: "Everything we keep", icon: CalendarDays },
];

function isTimeWindow(v: string | null): v is TimeWindow {
  return v === "1h" || v === "24h" || v === "2d";
}

/** The window picked last time, so a returning reader is one tap away. */
export function readSavedTimeWindow(): TimeWindow | null {
  try {
    const v = localStorage.getItem(TIME_WINDOW_KEY);
    return isTimeWindow(v) ? v : null;
  } catch {
    return null; // storage unavailable (private mode, blocked site data)
  }
}

/**
 * Shown on every start, before anything else: asks how far back to look,
 * and the map + feed are then scoped to it. It cannot be dismissed without
 * choosing — the filter panel still lets the reader change it afterwards.
 */
export function TimeWindowPrompt({
  events,
  now,
  loading,
  onChoose,
}: {
  events: SitrepEvent[];
  now: number | null;
  loading: boolean;
  onChoose: (w: TimeWindow) => void;
}) {
  const [suggested, setSuggested] = useState<TimeWindow>("24h");

  useEffect(() => {
    const saved = readSavedTimeWindow();
    if (saved) setSuggested(saved); // eslint-disable-line react-hooks/set-state-in-effect -- one-off read of browser-only storage after mount
  }, []);

  const countFor = (w: TimeWindow) => {
    if (now === null) return null;
    const cutoff = now - TIME_WINDOW_MS[w];
    return events.reduce((n, e) => (new Date(e.publishedAt).getTime() >= cutoff ? n + 1 : n), 0);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-canvas/90 backdrop-blur-sm" aria-hidden />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="time-window-title"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-[0_8px_40px_-8px_rgba(0,0,0,0.7)] md:p-6"
      >
        <p className="font-mono text-[10px] tracking-widest text-accent uppercase">SITREP</p>
        <h2 id="time-window-title" className="mt-1 text-lg font-semibold text-ink">
          How far back do you want to look?
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          The map and feed will show only this window. You can change it any time in Filters.
        </p>

        <div className="mt-4 space-y-2">
          {OPTIONS.map(({ id, title, hint, icon: Icon }) => {
            const count = countFor(id);
            return (
              <button
                key={id}
                type="button"
                autoFocus={id === suggested}
                onClick={() => onChoose(id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                  id === suggested
                    ? "border-accent/50 bg-accent/10"
                    : "border-border bg-surface-2/40 hover:border-border-strong hover:bg-surface-2",
                )}
              >
                <Icon className="size-5 shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">{title}</span>
                  <span className="block text-xs text-ink-faint">{hint}</span>
                </span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {loading && count === 0 ? "…" : count === null ? "" : `${count} stories`}
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
