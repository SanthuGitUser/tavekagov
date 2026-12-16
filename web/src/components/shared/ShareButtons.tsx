import { Check, Link2, MessageCircle } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * The public URL of an app path, with the trailing "/" the per-page preview HTML is
 * served at (build/pagePreviews.ts), so WhatsApp and X show that page's own card.
 */
export function shareUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const clean = path.replace(/\/+$/, "");
  return `${window.location.origin}${base}${clean}/`;
}

export function whatsAppHref(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

export function xHref(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

const buttonClass =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted";

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L1 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
    </svg>
  );
}

/**
 * Share on WhatsApp or X, or copy the link. `compact` shows icons only, for
 * buttons inside list cards.
 */
export function ShareButtons({
  text,
  url,
  compact = false,
  className,
}: {
  text: string;
  url: string;
  compact?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <div className={cn("flex shrink-0 flex-wrap items-center gap-1.5", className)} role="group" aria-label="Share">
      {compact ? null : <span className="mr-0.5 text-xs text-muted-foreground">Share</span>}
      <a
        href={whatsAppHref(text, url)}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonClass, "hover:text-emerald-700 dark:hover:text-emerald-300")}
        aria-label="Share on WhatsApp"
        title="Share on WhatsApp"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
        {compact ? null : "WhatsApp"}
      </a>
      <a
        href={xHref(text, url)}
        target="_blank"
        rel="noreferrer"
        className={buttonClass}
        aria-label="Share on X"
        title="Share on X"
      >
        <XLogo className="h-3 w-3" />
        {compact ? null : "Post"}
      </a>
      <button
        type="button"
        onClick={() => void copy()}
        className={buttonClass}
        aria-label={copied ? "Link copied" : "Copy link"}
        title={copied ? "Link copied" : "Copy link"}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <Link2 className="h-3.5 w-3.5" aria-hidden />}
        {compact ? null : copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
