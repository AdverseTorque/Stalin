import Image from "next/image";
import { cn } from "@/lib/cn";

/** The analyst's photo as a nav icon: glowing ring + unread dot until the Dossier is opened once. */
export function DossierAvatar({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span className="dossier-avatar block size-full overflow-hidden rounded-full ring-1 ring-accent/70">
        <Image src="/ug-avatar.webp" alt="" width={48} height={48} className="size-full object-cover" />
      </span>
      <span className="dossier-unseen absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent ring-2 ring-canvas" aria-hidden />
    </span>
  );
}
