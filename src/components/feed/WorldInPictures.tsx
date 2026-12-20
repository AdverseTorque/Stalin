"use client";

// Adapted from Skiper UI's HoverExpand_001 (Skiper 52) by @gurvinder-singh02,
// https://skiper-ui.com. Attribution kept as its free licence requires.
// Changes for SITREP: live news photos instead of fixed images, flex-grow
// instead of fixed rem widths (fits a 320px side panel and a phone alike),
// tap-to-expand then tap-to-open on touch screens, slow autoplay until the
// viewer interacts, broken images dropped, no Swiper dependency.

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Camera, ChevronDown } from "lucide-react";
import type { WorldPhoto } from "@/app/api/photos/route";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { cn } from "@/lib/cn";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : { photos: [] }));
const SEVERITY_DOT: Record<WorldPhoto["severity"], string> = {
  low: "bg-ink-faint",
  medium: "bg-amber-400",
  high: "bg-orange-500",
  critical: "bg-red-500",
};
const AUTOPLAY_MS = 6000;

export function WorldInPictures({
  onOpen,
  docked = false,
}: {
  onOpen: (photo: WorldPhoto) => void;
  /** Docked under the map: no divider, shorter strip. */
  docked?: boolean;
}) {
  const { data } = useSWR<{ photos: WorldPhoto[] }>("/api/photos", fetcher, {
    refreshInterval: 15 * 60_000,
    revalidateOnFocus: false,
  });
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const photos = useMemo(() => (data?.photos ?? []).filter((p) => !broken.has(p.id)), [data, broken]);
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (touched || reduceMotion || collapsed || photos.length < 2) return;
    const t = setInterval(() => setActive((i) => (i + 1) % photos.length), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [touched, reduceMotion, collapsed, photos.length]);

  if (photos.length < 3) return null;
  const current = Math.min(active, photos.length - 1);

  return (
    <section className={cn(docked ? "shrink-0 px-3 pt-1 pb-3" : "border-b border-border px-2 pt-2 pb-2.5")} aria-label="World in Pictures">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="mb-1.5 flex min-h-8 w-full items-center gap-1.5 px-1 font-mono text-[10px] tracking-widest text-ink-muted uppercase"
      >
        <Camera className="size-3.5 text-accent" aria-hidden />
        World in Pictures
        <span className="text-ink-faint normal-case tracking-normal">· updated hourly</span>
        <ChevronDown className={cn("ml-auto size-3.5 transition-transform", collapsed && "-rotate-90")} aria-hidden />
      </button>

      {!collapsed && (
        <div className={cn("flex w-full gap-1", docked ? "h-28 lg:h-36" : "h-44 lg:h-40")} onPointerEnter={() => setTouched(true)}>
          {photos.map((photo, index) => {
            const isActive = index === current;
            return (
              <motion.button
                key={photo.id}
                type="button"
                aria-label={isActive ? `Open: ${photo.title}` : `Show: ${photo.title}`}
                className="relative min-w-0 basis-0 overflow-hidden rounded-2xl bg-surface-2 text-left"
                initial={false}
                animate={{ flexGrow: isActive ? 9 : 1 }}
                transition={{ duration: 0.35, ease: "easeInOut" }}
                onHoverStart={() => setActive(index)}
                onFocus={() => setActive(index)}
                onClick={() => {
                  setTouched(true);
                  if (isActive) onOpen(photo);
                  else setActive(index);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- hot-linked from many news hosts; next/image would need every domain allow-listed */}
                <img
                  src={photo.imageUrl}
                  alt=""
                  loading={index < 3 ? "eager" : "lazy"}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBroken((b) => new Set(b).add(photo.id))}
                  className={cn(
                    "absolute inset-0 size-full object-cover transition-[filter] duration-300",
                    !isActive && "brightness-75 saturate-50",
                  )}
                />
                <AnimatePresence>
                  {isActive && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/30 to-transparent p-3"
                    >
                      <span className="mb-1 flex items-center gap-1.5 font-mono text-[9px] tracking-widest text-white/75 uppercase">
                        <span className={cn("size-1.5 rounded-full", SEVERITY_DOT[photo.severity])} aria-hidden />
                        <span className="truncate">{photo.country}</span>
                      </span>
                      <span className="line-clamp-2 text-[13px] leading-snug font-semibold text-white">{photo.title}</span>
                      <span className="mt-1 truncate font-mono text-[9px] text-white/60">
                        {photo.source} · <TimeAgo iso={photo.publishedAt} />
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      )}
    </section>
  );
}
