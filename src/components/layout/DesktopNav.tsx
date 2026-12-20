"use client";

import { Rss, Users, GraduationCap, Bot, BrainCircuit } from "lucide-react";
import { DossierAvatar } from "@/components/ui/DossierAvatar";
import type { LucideIcon } from "lucide-react";
import type { NavTab } from "@/lib/types";
import { cn } from "@/lib/cn";

const TABS: { id: Exclude<NavTab, "map">; label: string; icon: LucideIcon }[] = [
  { id: "feed", label: "Feed", icon: Rss },
  { id: "ai", label: "AI", icon: BrainCircuit },
  { id: "agents", label: "Agents", icon: Users },
  { id: "upsc", label: "UPSC", icon: GraduationCap },
  { id: "stalin", label: "Stalin", icon: Bot },
];

export function DesktopNav({
  active,
  onChange,
  onDossier,
}: {
  active: NavTab;
  onChange: (tab: NavTab) => void;
  onDossier: () => void;
}) {
  return (
    <nav className="hidden items-center gap-1 border-b border-border px-2 py-1.5 lg:flex">
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] tracking-wide uppercase transition-colors",
              isActive
                ? "bg-accent/10 text-accent shadow-[inset_0_-2px_0_var(--color-accent),0_0_18px_-6px_var(--color-accent)]"
                : "text-ink-faint hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon className="size-3.5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
            {label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={onDossier}
        title="The analyst behind SITREP"
        className="ml-auto flex items-center gap-2 rounded-full border border-accent/30 bg-accent/5 py-0.5 pr-3 pl-0.5 font-mono text-[11px] tracking-wide text-ink-muted uppercase transition-colors hover:border-accent/60 hover:bg-accent/10 hover:text-ink"
      >
        <DossierAvatar className="size-6" />
        Dossier
      </button>
    </nav>
  );
}
