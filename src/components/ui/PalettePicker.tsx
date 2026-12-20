"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import { PALETTES, applyPalette, currentPalette, type PaletteId } from "@/lib/palette";
import { cn } from "@/lib/cn";

/** Top-bar colour-scheme menu. The choice is remembered on this device. */
export function PalettePicker() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<PaletteId>("ops");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open) setActive(currentPalette());
          setOpen(!open);
        }}
        aria-label="Colour scheme"
        aria-expanded={open}
        title="Colour scheme"
        className="rounded-full p-2 text-ink-muted hover:text-ink"
      >
        <Palette className="size-4.5" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-50 mt-1 w-52 rounded-xl border border-border-strong bg-surface p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]"
        >
          <p className="px-2 pt-1 pb-1.5 font-mono text-[9px] tracking-widest text-ink-faint uppercase">
            Colour scheme
          </p>
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={active === p.id}
              onClick={() => {
                applyPalette(p.id);
                setActive(p.id);
              }}
              className={cn(
                "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-xs transition-colors hover:bg-surface-2",
                active === p.id ? "text-ink" : "text-ink-muted",
              )}
            >
              <span
                className="relative size-6 shrink-0 overflow-hidden rounded-full border border-white/15"
                style={{ background: `linear-gradient(135deg, ${p.canvas} 50%, ${p.accent} 50%)` }}
                aria-hidden
              />
              <span className="flex-1">{p.label}</span>
              {active === p.id && <Check className="size-3.5 text-accent" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
