"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { KeyRound, Loader2, LogOut, ShieldCheck, ShieldEllipsis } from "lucide-react";
import { cn } from "@/lib/cn";

type Mode = "request" | "code";

async function post(url: string, body: unknown): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, message: json.message ?? json.error ?? (res.ok ? "Done." : "Something went wrong.") };
  } catch {
    return { ok: false, message: "Network error. Try again." };
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-left">
      <span className="mb-1 block font-mono text-[10px] tracking-wide text-ink-faint uppercase">{label}</span>
      {children}
    </label>
  );
}

const input =
  "w-full rounded-lg border border-border-strong bg-canvas/60 px-3 py-2.5 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none lg:py-2 lg:text-sm";

/** Locked OSINT tab: ask the owner for a code, or unlock with one. */
export function OsintGate({ open, onUnlocked }: { open: boolean; onUnlocked: () => void }) {
  const [mode, setMode] = useState<Mode>("request");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setNote(null);
    const r = await post(mode === "request" ? "/api/osint/request" : "/api/osint/unlock", f);
    setBusy(false);
    if (r.ok && mode === "code") return onUnlocked();
    setNote({ ok: r.ok, text: r.message });
    if (r.ok) form.reset();
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-8 text-center">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-accent/40 bg-accent/10 shadow-[0_0_30px_-8px_var(--color-accent)]">
        <ShieldEllipsis className="size-7 text-accent" aria-hidden />
      </span>
      <h3 className="text-base font-semibold text-ink">OSINT news is restricted</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
        Raw open-source intelligence from Telegram channels: unverified, fast and often graphic. Access is given
        person by person.
      </p>

      {!open ? (
        <p className="mt-5 rounded-lg border border-dashed border-border p-3 font-mono text-[11px] text-ink-faint">
          Access requests aren&apos;t open yet.
        </p>
      ) : (
        <>
          <div className="mt-5 flex gap-1 rounded-lg border border-border p-1" role="tablist">
            {(
              [
                ["request", "Request access"],
                ["code", "I have a code"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setNote(null);
                }}
                className={cn(
                  "min-h-9 flex-1 rounded-md font-mono text-[10px] tracking-wide uppercase transition-colors",
                  mode === m ? "bg-accent/15 text-accent" : "text-ink-faint hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <form key={mode} onSubmit={submit} className="mt-4 space-y-3">
            {mode === "request" && (
              <Field label="Your name">
                <input name="name" required minLength={2} maxLength={60} autoComplete="name" className={input} />
              </Field>
            )}
            <Field label="Email">
              <input name="email" type="email" required maxLength={120} autoComplete="email" className={input} />
            </Field>
            {mode === "request" ? (
              <>
                <Field label="Why do you need it? (optional)">
                  <textarea name="reason" maxLength={300} rows={2} className={cn(input, "resize-none")} />
                </Field>
                {/* honeypot: invisible to people, bots fill it */}
                <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              </>
            ) : (
              <Field label="Access code">
                <input
                  name="code"
                  required
                  maxLength={20}
                  autoComplete="one-time-code"
                  placeholder="XXXX-XXXX"
                  className={cn(input, "font-mono tracking-widest uppercase")}
                />
              </Field>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent font-mono text-xs font-semibold tracking-wide text-canvas uppercase disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />}
              {mode === "request" ? "Send request" : "Unlock"}
            </button>
          </form>
          {note && (
            <p role="status" className={cn("mt-3 text-sm", note.ok ? "text-online" : "text-red-300")}>
              {note.text}
            </p>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-ink-faint">
            {mode === "request"
              ? "Your request goes to the site owner, who replies with a code tied to your email."
              : "The code only works with the email it was issued for."}
          </p>
        </>
      )}
    </div>
  );
}

/** Thin bar above the unlocked OSINT feed: who is signed in, and sign out. */
export function OsintViewerBar({ name, onSignedOut }: { name: string; onSignedOut: () => void }) {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-online/5 px-3 py-1.5 font-mono text-[10px] text-ink-muted">
      <ShieldCheck className="size-3.5 shrink-0 text-online" aria-hidden />
      <span className="min-w-0 truncate">OSINT unlocked · {name}</span>
      <button
        type="button"
        onClick={async () => {
          await fetch("/api/osint/logout", { method: "POST" });
          onSignedOut();
        }}
        className="ml-auto flex min-h-8 shrink-0 items-center gap-1 rounded px-1.5 uppercase hover:text-ink"
      >
        <LogOut className="size-3" aria-hidden /> Sign out
      </button>
    </div>
  );
}
