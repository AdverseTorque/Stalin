import Image from "next/image";
import { ExternalLink } from "lucide-react";

const LINKEDIN_URL = "https://www.linkedin.com/in/guptautkarsh1320/";

const POINTS = [
  <>
    Former content partner with <strong className="font-semibold text-ink">WION</strong> through its user-generated
    content (UGC) programme, and later a writer for <strong className="font-semibold text-ink">Asiana Times</strong>.
  </>,
  <>Over six years of following geopolitics, alongside a keen eye on Indian politics and finance.</>,
  <>
    Interests: <strong className="font-semibold text-ink">ferroequinology</strong> (the study of railways),{" "}
    <strong className="font-semibold text-ink">polemology</strong> (the study of war) and{" "}
    <strong className="font-semibold text-ink">poetry</strong>.
  </>,
];

/** "About" — opened from the nav as a sheet (bottom sheet on phones). */
export function AboutPanel() {
  return (
    <div className="flex flex-col items-center gap-5 px-5 py-6 text-center md:px-8">
      <a
        href={LINKEDIN_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Utkarsh Gupta on LinkedIn (opens in a new tab)"
        className="rounded-full ring-2 ring-accent/40 ring-offset-4 ring-offset-surface transition hover:ring-accent"
      >
        <Image
          src="/ug-avatar.webp"
          alt="Utkarsh Gupta"
          width={128}
          height={128}
          className="size-28 rounded-full object-cover md:size-32"
          loading="eager"
        />
      </a>

      <div>
        <h3 className="text-xl font-semibold text-ink">Utkarsh Gupta</h3>
        <p className="mt-1 font-mono text-[11px] tracking-widest text-accent uppercase">
          Geopolitics · Indian politics · Finance
        </p>
      </div>

      <ul className="w-full max-w-md space-y-2.5 text-left text-sm leading-relaxed text-ink-muted">
        {POINTS.map((p, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent/70" aria-hidden />
            <span>{p}</span>
          </li>
        ))}
      </ul>

      <a
        href={LINKEDIN_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-5 font-mono text-xs tracking-wide text-accent uppercase transition-colors hover:bg-accent/20"
      >
        LinkedIn
        <ExternalLink className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}
