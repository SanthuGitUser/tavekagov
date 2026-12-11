import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type PageLoadingProps = {
  label?: string;
  className?: string;
};

// Varied widths so the placeholder reads as a list of titles, not a grid of bars.
const ROW_WIDTHS = ["w-11/12", "w-4/5", "w-3/4", "w-5/6", "w-2/3", "w-4/5"];

/**
 * Loading placeholder shaped like the list that is about to appear (a heading and
 * release cards), so the page doesn't jump when the data arrives.
 */
export function PageLoading({ label = "Loading…", className }: PageLoadingProps) {
  return (
    <div
      className={cn("flex min-h-[12rem] flex-col gap-2.5 p-3 sm:p-4", className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <Skeleton className="mb-1 h-6 w-56" />
      {ROW_WIDTHS.map((width, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border border-border/70 bg-card px-3.5 py-3 shadow-card"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className={cn("h-4", width)} />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-8 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}
