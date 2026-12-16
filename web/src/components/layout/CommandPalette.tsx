import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, CornerDownLeft, ExternalLink, Loader2, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { loadSiteSearchDocuments } from "@/lib/siteSearchDocuments";
import { querySearchIndex, type SearchDocument } from "@/lib/siteSearchIndex";
import { cn } from "@/lib/utils";

/** Pages offered before anything is typed. */
const QUICK_LINKS: SearchDocument[] = [
  { id: "go-all-releases", title: "All releases", subtitle: "Press and photo releases", href: "/releases", dataset: "Go to" },
  { id: "go-dipr", title: "Press releases", subtitle: "Calendar", href: "/press-releases", dataset: "Go to" },
  { id: "go-dipr-dept", title: "Press releases", subtitle: "By department", href: "/press-releases?view=department", dataset: "Go to" },
  { id: "go-dipr-min", title: "Press releases", subtitle: "By minister", href: "/press-releases?view=minister", dataset: "Go to" },
  { id: "go-gov", title: "Photo releases", subtitle: "Calendar", href: "/gov-press-releases", dataset: "Go to" },
  { id: "go-dvac", title: "DVAC", subtitle: "Vigilance press releases", href: "/dvac-press-releases", dataset: "Go to" },
  { id: "go-stats", title: "TN in Numbers", subtitle: "Economy, finances, prices, jobs", href: "/stats", dataset: "Go to" },
  { id: "go-election", title: "Election Results", subtitle: "2026 Assembly", href: "/election-results", dataset: "Go to" },
  { id: "go-about", title: "About", subtitle: "Sources and disclaimer", href: "/about", dataset: "Go to" },
];

function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/**
 * ⌘K / Ctrl+K quick search over the site search index. Loaded on first open, so
 * the index and its data stay out of the initial download.
 */
export default function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    loadSiteSearchDocuments()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const typed = query.trim().length >= 2;
  const results = useMemo(
    () => (typed ? (ready ? querySearchIndex(query, 30) : []) : QUICK_LINKS),
    [query, ready, typed],
  );

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(result: SearchDocument | undefined) {
    if (!result) return;
    onOpenChange(false);
    setQuery("");
    if (isExternal(result.href)) {
      window.open(result.href, "_blank", "noopener,noreferrer");
    } else {
      navigate(result.href, { viewTransition: true });
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[active]);
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/40 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 animate-fade-in overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">Quick search</DialogPrimitive.Title>
          <div className="flex items-center gap-2 border-b border-border px-3.5">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search releases, or jump to a page…"
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              aria-label="Quick search"
              role="combobox"
              aria-expanded="true"
              aria-controls="command-palette-results"
              aria-activedescendant={results[active] ? `command-palette-${active}` : undefined}
            />
            {typed && !ready ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" /> : null}
            <kbd className="hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">
              Esc
            </kbd>
          </div>

          <ul id="command-palette-results" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
            {!typed ? (
              <li className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Pages
              </li>
            ) : null}
            {typed && ready && results.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-muted-foreground">No matches for “{query.trim()}”.</li>
            ) : null}
            {results.map((result, index) => (
              <li
                key={result.id}
                id={`command-palette-${index}`}
                data-index={index}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(result)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm",
                  index === active ? "bg-accent text-accent-foreground" : "text-foreground",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{result.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {result.dataset}
                    {result.subtitle ? ` · ${result.subtitle}` : ""}
                  </p>
                </div>
                {isExternal(result.href) ? (
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : index === active ? (
                  <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                )}
              </li>
            ))}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
