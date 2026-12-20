"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, Feather, Swords, TrainFront } from "lucide-react";
import { LINKEDIN_URL } from "@/lib/dossier";

const STATS = [
  { value: "6+ yrs", label: "Geopolitics" },
  { value: "WION", label: "UGC content partner" },
  { value: "Asiana Times", label: "Writer" },
];

const INTERESTS = [
  { icon: TrainFront, name: "Ferroequinology", gloss: "the study of railways" },
  { icon: Swords, name: "Polemology", gloss: "the study of war" },
  { icon: Feather, name: "Poetry", gloss: "the craft of verse" },
];

const rise = {
  hidden: { opacity: 0, y: 10 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.08 * i, duration: 0.35 } }),
};

function LinkedInGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.46c.98 0 1.77-.77 1.77-1.73V1.73C24 .77 23.21 0 22.23 0Z" />
    </svg>
  );
}

/** "Dossier": the analyst behind SITREP, opened from the nav as a sheet (bottom sheet on phones). */
export function AboutPanel() {
  return (
    <div className="relative overflow-hidden">
      {/* soft accent wash behind the portrait */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-24 h-72"
        style={{ background: "radial-gradient(closest-side, color-mix(in oklch, var(--color-accent) 22%, transparent), transparent)" }}
        aria-hidden
      />

      <div className="relative flex items-center justify-between border-b border-dashed border-border-strong px-5 py-2 font-mono text-[9px] tracking-[0.25em] text-ink-faint uppercase md:px-8">
        <span>File no. UG-1320</span>
        <span className="rotate-[-4deg] rounded border border-accent/60 px-1.5 py-0.5 text-accent">Declassified</span>
      </div>

      <div className="relative flex flex-col items-center gap-5 px-5 pt-7 pb-6 text-center md:px-8">
        <motion.a
          href={LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Utkarsh Gupta on LinkedIn (opens in a new tab)"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", damping: 16, stiffness: 180 }}
          className="group relative rounded-full p-[3px]"
        >
          {/* rotating radar ring */}
          <span
            className="absolute inset-0 animate-[spin_6s_linear_infinite] rounded-full"
            style={{ background: "conic-gradient(from 0deg, transparent 0 55%, var(--color-accent) 85%, var(--color-accent-strong))" }}
            aria-hidden
          />
          <span className="relative block overflow-hidden rounded-full border-4 border-surface">
            <Image
              src="/ug-avatar.webp"
              alt="Utkarsh Gupta"
              width={128}
              height={128}
              className="size-28 rounded-full object-cover transition-transform duration-500 group-hover:scale-105 md:size-32"
              loading="eager"
            />
            {/* scan line */}
            <span
              className="dossier-scan pointer-events-none absolute inset-x-0 h-8"
              style={{ background: "linear-gradient(to bottom, transparent, color-mix(in oklch, var(--color-accent) 35%, transparent), transparent)" }}
              aria-hidden
            />
          </span>
          <span className="absolute -right-1 bottom-2 flex size-8 items-center justify-center rounded-full border-2 border-surface bg-[#0a66c2] text-white shadow-lg transition-transform group-hover:scale-110">
            <LinkedInGlyph className="size-3.5" />
          </span>
        </motion.a>

        <motion.div variants={rise} initial="hidden" animate="show" custom={1}>
          <p className="font-mono text-[10px] tracking-[0.3em] text-ink-faint uppercase">The analyst behind SITREP</p>
          <h3 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">Utkarsh Gupta</h3>
          <p className="mt-1 font-mono text-[11px] tracking-widest text-accent uppercase">
            Geopolitics · Indian politics · Finance
          </p>
        </motion.div>

        <motion.dl
          variants={rise}
          initial="hidden"
          animate="show"
          custom={2}
          className="grid w-full max-w-md grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border bg-surface-2/60"
        >
          {STATS.map((s) => (
            <div key={s.label} className="px-2 py-3">
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-sm font-semibold text-ink">{s.value}</dd>
              <dd className="mt-0.5 font-mono text-[9px] leading-tight tracking-wide text-ink-faint uppercase">{s.label}</dd>
            </div>
          ))}
        </motion.dl>

        <motion.p
          variants={rise}
          initial="hidden"
          animate="show"
          custom={3}
          className="max-w-md text-left text-sm leading-relaxed text-ink-muted"
        >
          A former content partner with <strong className="font-semibold text-ink">WION</strong> through its
          user-generated content (UGC) programme, and later a writer for{" "}
          <strong className="font-semibold text-ink">Asiana Times</strong>. Six years and counting of following
          geopolitics closely, with a keen eye on Indian politics and finance.
        </motion.p>

        <motion.div variants={rise} initial="hidden" animate="show" custom={4} className="w-full max-w-md">
          <p className="mb-2 text-left font-mono text-[9px] tracking-[0.25em] text-ink-faint uppercase">Fields of interest</p>
          <ul className="grid gap-2 sm:grid-cols-3">
            {INTERESTS.map(({ icon: Icon, name, gloss }) => (
              <li
                key={name}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-left transition-colors hover:border-accent/40 sm:flex-col sm:items-start sm:gap-1.5"
              >
                <Icon className="size-4 shrink-0 text-accent" aria-hidden />
                <span>
                  <span className="block text-xs font-semibold text-ink">{name}</span>
                  <span className="block font-mono text-[9px] text-ink-faint">{gloss}</span>
                </span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.a
          variants={rise}
          initial="hidden"
          animate="show"
          custom={5}
          href={LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-mono text-xs font-semibold tracking-wide text-canvas uppercase shadow-[0_0_24px_-4px_var(--color-accent)] transition-shadow hover:shadow-[0_0_36px_-2px_var(--color-accent)]"
        >
          <LinkedInGlyph className="size-3.5" />
          Connect on LinkedIn
          <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
        </motion.a>
      </div>
    </div>
  );
}
