import { ExternalLink, FileText } from "lucide-react";

import { cn } from "@/lib/utils";

/** Compact "PDF" button used on release cards; opens the source document in a new tab. */
export function PdfLink({ href, title, className }: { href: string; title: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors",
        "hover:border-primary/40 hover:bg-primary hover:text-primary-foreground",
        className,
      )}
      aria-label={`Open PDF: ${title}`}
    >
      <FileText className="h-3.5 w-3.5" />
      PDF
      <ExternalLink className="h-3 w-3 opacity-60" />
    </a>
  );
}

/** Shared look for a release card (light shadow, lifts on hover, fades in). */
export const releaseCardClassName =
  "group flex animate-fade-in items-center gap-3 rounded-lg border border-border/70 bg-card px-3.5 py-3 shadow-card transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-card-hover";
