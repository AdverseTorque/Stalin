"use client";

import { X } from "lucide-react";
import { DossierAvatar } from "@/components/ui/DossierAvatar";
import { markDossierSeen } from "@/lib/dossier";

/**
 * One-time nudge towards the Dossier, sliding in a few seconds after the
 * dashboard loads. CSS hides it for good once the Dossier has been opened or
 * the nudge dismissed (see .dossier-unseen in globals.css).
 */
export function DossierTeaser({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="dossier-unseen dossier-teaser fixed right-3 bottom-20 z-20 lg:top-[8.5rem] lg:right-4 lg:bottom-auto">
      <div className="relative flex max-w-[19rem] items-center gap-3 rounded-2xl border border-accent/40 bg-surface/95 py-2.5 pr-9 pl-2.5 shadow-[0_12px_40px_-10px_color-mix(in_oklch,var(--color-accent)_45%,transparent)] backdrop-blur">
        <button type="button" onClick={onOpen} className="flex items-center gap-3 text-left">
          <DossierAvatar className="size-10" />
          <span>
            <span className="block text-xs font-semibold text-ink">Who&apos;s behind SITREP?</span>
            <span className="block font-mono text-[10px] whitespace-nowrap text-accent">Open the analyst&apos;s dossier →</span>
          </span>
        </button>
        <button
          type="button"
          onClick={markDossierSeen}
          aria-label="Dismiss"
          className="absolute top-1/2 right-1 -translate-y-1/2 rounded-full p-2 text-ink-faint hover:text-ink"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
