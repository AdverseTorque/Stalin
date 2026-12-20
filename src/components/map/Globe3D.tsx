"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { CATEGORY_HEX, SEVERITY_ORDER, type SitrepEvent } from "@/lib/types";

// "Holographic" 3D globe on a plain 2D canvas: an orthographic projection of
// ~4,200 land dots (public/data/globe-dots.json, pre-sampled from the India
// point-of-view boundaries by scripts/build-globe-dots.mjs) plus the event
// markers. No three.js and no country shapes at runtime: the old WebGL globe
// stalled the UI, this one is a few thousand arc() calls a frame, and it
// stops drawing when hidden or off-screen.

const DEG = Math.PI / 180;
const HOME = { lng: 78, lat: 18 }; // starts over India
const AUTO_SPIN = 4; // degrees per second
const IDLE_RESUME_MS = 4000;

let dotsCache: Float32Array | null = null;
async function loadDots(): Promise<Float32Array> {
  if (dotsCache) return dotsCache;
  const arr: number[] = await fetch("/data/globe-dots.json").then((r) => r.json());
  dotsCache = new Float32Array(arr);
  return dotsCache;
}

interface Group {
  lat: number;
  lng: number;
  events: SitrepEvent[];
  lead: SitrepEvent;
  critical: boolean;
}

// Coarser than the flat map (1°): on a globe, nearby markers overlap anyway.
function group(events: SitrepEvent[]): Group[] {
  const m = new Map<string, SitrepEvent[]>();
  for (const e of events) {
    if (e.lat === null || e.lng === null) continue;
    const k = `${Math.round(e.lat)},${Math.round(e.lng)}`;
    const l = m.get(k);
    if (l) l.push(e);
    else m.set(k, [e]);
  }
  return [...m.values()].map((list) => {
    const lead = [...list].sort(
      (a, b) =>
        SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity] ||
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    )[0];
    return { lat: lead.lat!, lng: lead.lng!, events: list, lead, critical: list.some((e) => e.severity === "critical") };
  });
}

type RGB = [number, number, number];
/** Palette tokens are hex (globals.css); anything else falls back. */
function cssRgb(name: string, fallback: RGB): RGB {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGB;
const rgba = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const BLACK: RGB = [0, 0, 0];

export const Globe3D = memo(function Globe3D({
  events,
  selectedEventId,
  onSelectEvent,
  onSelectCountry,
  loading = false,
}: {
  events: SitrepEvent[];
  selectedEventId: string | null;
  onSelectEvent: (id: string) => void;
  onSelectCountry: (country: string) => void;
  loading?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const groups = useMemo(() => group(events), [events]);
  const [hover, setHover] = useState<{ x: number; y: number; g: Group } | null>(null);

  // Everything the animation loop reads lives in one ref, so the loop
  // never restarts on re-render.
  const st = useRef({
    lng: HOME.lng,
    lat: HOME.lat,
    target: null as null | { lng: number; lat: number },
    zoom: 1,
    lastInteract: 0,
    groups: [] as Group[],
    selectedId: null as string | null,
    hits: [] as { x: number; y: number; r: number; g: Group }[],
    drag: null as null | { x: number; y: number; lng: number; lat: number; moved: boolean },
  });
  st.current.groups = groups;
  st.current.selectedId = selectedEventId;

  // Swing round to a selected event.
  useEffect(() => {
    const e = events.find((x) => x.id === selectedEventId);
    if (e && e.lat !== null && e.lng !== null) st.current.target = { lng: e.lng, lat: Math.max(-50, Math.min(50, e.lat)) };
  }, [selectedEventId, events]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dots: Float32Array | null = null;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let colors: { accent: RGB; ocean: RGB; ink: RGB } = { accent: [56, 189, 248], ocean: [10, 26, 54], ink: [231, 236, 246] };
    let colorsAt = 0;
    let w = 0, h = 0, dpr = 1;

    loadDots().then((d) => (dots = d)).catch(() => {});

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(wrap);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden || w === 0) return;
      const s = st.current;
      if (now - colorsAt > 1000) {
        colors = {
          accent: cssRgb("--color-accent", colors.accent),
          ocean: cssRgb("--color-ocean", colors.ocean),
          ink: cssRgb("--color-ink", colors.ink),
        };
        colorsAt = now;
      }

      // Motion: ease towards a target, else spin slowly when idle.
      if (s.target) {
        const d = ((s.target.lng - s.lng + 540) % 360) - 180;
        s.lng += d * Math.min(1, dt * 4);
        s.lat += (s.target.lat - s.lat) * Math.min(1, dt * 4);
        if (Math.abs(d) < 0.3 && Math.abs(s.target.lat - s.lat) < 0.3) s.target = null;
      } else if (!s.drag && !reduce && now - s.lastInteract > IDLE_RESUME_MS) {
        s.lng += AUTO_SPIN * dt;
      }

      const cx = (w / 2) * dpr;
      const cy = (h / 2) * dpr;
      const R = Math.min(w, h) * 0.42 * s.zoom * dpr;
      const l0 = s.lng * DEG, p0 = s.lat * DEG;
      const sp0 = Math.sin(p0), cp0 = Math.cos(p0);
      const proj = (lat: number, lng: number) => {
        const p = lat * DEG, dl = lng * DEG - l0;
        const cp = Math.cos(p), sp = Math.sin(p), cdl = Math.cos(dl);
        const z = sp0 * sp + cp0 * cp * cdl; // > 0 = facing us
        return { x: cx + R * cp * Math.sin(dl), y: cy - R * (cp0 * sp - sp0 * cp * cdl), z };
      };

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Atmosphere halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
      halo.addColorStop(0, rgba(colors.accent, 0.3));
      halo.addColorStop(1, rgba(colors.accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Ocean sphere, lit from the upper left
      const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      sea.addColorStop(0, rgba(mix(colors.ocean, colors.accent, 0.3)));
      sea.addColorStop(0.55, rgba(colors.ocean));
      sea.addColorStop(1, rgba(mix(colors.ocean, BLACK, 0.45)));
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = sea;
      ctx.fill();

      // Graticule
      ctx.strokeStyle = rgba(colors.accent, 0.14);
      ctx.lineWidth = dpr * 0.6;
      const line = (pts: [number, number][]) => {
        ctx.beginPath();
        let pen = false;
        for (const [la, lo] of pts) {
          const q = proj(la, lo);
          if (q.z <= 0) { pen = false; continue; }
          if (pen) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
          pen = true;
        }
        ctx.stroke();
      };
      for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => [lat, -180 + i * 5]));
      for (let lng = -180; lng < 180; lng += 30) line(Array.from({ length: 37 }, (_, i) => [-90 + i * 5, lng]));

      // Land dots: brighter towards the centre of the disc
      if (dots) {
        ctx.fillStyle = rgba(mix(colors.ink, colors.accent, 0.55));
        const r = 1.15 * dpr * Math.max(0.8, s.zoom * 0.9);
        for (let i = 0; i < dots.length; i += 2) {
          const q = proj(dots[i], dots[i + 1]);
          if (q.z <= 0.02) continue;
          ctx.globalAlpha = 0.25 + 0.65 * q.z;
          ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r);
        }
        ctx.globalAlpha = 1;
      }

      // Rim light
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(colors.accent, 0.55);
      ctx.lineWidth = 1.2 * dpr;
      ctx.shadowColor = rgba(colors.accent);
      ctx.shadowBlur = 18 * dpr;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Event markers
      const pulse = (now % 2000) / 2000;
      const hits: typeof s.hits = [];
      for (const g of s.groups) {
        const q = proj(g.lat, g.lng);
        if (q.z <= 0.05) continue;
        const color = CATEGORY_HEX[g.lead.category];
        const rr = (2.6 + Math.min(7, Math.sqrt(g.events.length) * 1.3)) * dpr * (0.6 + 0.4 * q.z);
        if (g.critical && !reduce) {
          ctx.beginPath();
          ctx.arc(q.x, q.y, rr * (1 + pulse * 1.8), 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.globalAlpha = (1 - pulse) * 0.8;
          ctx.lineWidth = 1.4 * dpr;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(q.x, q.y, rr, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12 * dpr;
        ctx.globalAlpha = 0.55 + 0.45 * q.z;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        if (s.selectedId && g.events.some((e) => e.id === s.selectedId)) {
          ctx.beginPath();
          ctx.arc(q.x, q.y, rr + 3 * dpr, 0, Math.PI * 2);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6 * dpr;
          ctx.stroke();
        }
        if (g.events.length > 1 && rr > 6 * dpr) {
          ctx.fillStyle = "#0a1022";
          ctx.font = `600 ${Math.round(rr * 0.95)}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(g.events.length > 99 ? "99+" : String(g.events.length), q.x, q.y + dpr * 0.5);
        }
        hits.push({ x: q.x / dpr, y: q.y / dpr, r: Math.max(8, rr / dpr + 3), g });
      }
      s.hits = hits;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const hitAt = (x: number, y: number) => {
    let best: Group | null = null;
    let bestD = Infinity;
    for (const h of st.current.hits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < h.r && d < bestD) { best = h.g; bestD = d; }
    }
    return best;
  };
  const local = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomBy = (f: number) => {
    st.current.zoom = Math.max(0.7, Math.min(3, st.current.zoom * f));
    st.current.lastInteract = performance.now();
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`3D globe with ${groups.length} event locations. Drag to rotate.`}
        className="absolute inset-0 touch-none"
        style={{ cursor: hover ? "pointer" : st.current.drag ? "grabbing" : "grab" }}
        onPointerDown={(e) => {
          const s = st.current;
          (e.target as Element).setPointerCapture(e.pointerId);
          s.drag = { x: e.clientX, y: e.clientY, lng: s.lng, lat: s.lat, moved: false };
          s.target = null;
          s.lastInteract = performance.now();
        }}
        onPointerMove={(e) => {
          const s = st.current;
          if (s.drag) {
            const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y;
            if (Math.hypot(dx, dy) > 4) s.drag.moved = true;
            const k = 0.35 / s.zoom;
            s.lng = s.drag.lng - dx * k;
            s.lat = Math.max(-60, Math.min(60, s.drag.lat + dy * k));
            s.lastInteract = performance.now();
            if (hover) setHover(null);
            return;
          }
          if (e.pointerType !== "mouse") return;
          const p = local(e);
          const g = hitAt(p.x, p.y);
          setHover(g ? { ...p, g } : null);
        }}
        onPointerUp={(e) => {
          const s = st.current;
          const moved = s.drag?.moved;
          s.drag = null;
          s.lastInteract = performance.now();
          if (moved) return;
          const p = local(e);
          const g = hitAt(p.x, p.y);
          if (!g) return;
          if (g.events.length === 1) onSelectEvent(g.lead.id);
          else onSelectCountry(g.lead.country);
        }}
        onPointerLeave={() => setHover(null)}
        onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)}
        onDoubleClick={() => {
          st.current.target = { ...HOME };
          st.current.zoom = 1;
        }}
      />

      {hover && (
        <div
          className="panel pointer-events-none absolute z-10 max-w-64 rounded-lg px-2.5 py-1.5 text-xs"
          style={{ left: Math.min(hover.x + 14, (wrapRef.current?.clientWidth ?? 0) - 260), top: hover.y + 14 }}
        >
          <span className="block font-mono text-[9px] tracking-widest text-ink-faint uppercase">
            {hover.g.lead.country}
            {hover.g.events.length > 1 ? ` · ${hover.g.events.length} events, click to filter` : ""}
          </span>
          <span className="line-clamp-2 text-ink">{hover.g.lead.title}</span>
        </div>
      )}

      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        {[
          { label: "Zoom in", Icon: Plus, on: () => zoomBy(1.25) },
          { label: "Zoom out", Icon: Minus, on: () => zoomBy(1 / 1.25) },
          {
            label: "Back to India",
            Icon: RotateCcw,
            on: () => {
              st.current.target = { ...HOME };
              st.current.zoom = 1;
            },
          },
        ].map(({ label, Icon, on }) => (
          <button
            key={label}
            type="button"
            onClick={on}
            aria-label={label}
            title={label}
            className="panel flex size-9 items-center justify-center rounded-lg text-ink-muted hover:text-accent"
          >
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
      </div>

      {loading && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 text-center font-mono text-[10px] tracking-widest text-ink-faint uppercase">
          Loading events…
        </div>
      )}
    </div>
  );
});
