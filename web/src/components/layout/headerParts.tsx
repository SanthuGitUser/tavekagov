import type { ReactNode } from "react";

import { VariantSwitch } from "@/components/layout/VariantSwitch";
import { cn } from "@/lib/utils";

export const headerShellClassName =
  "flex min-h-[4.5rem] flex-col justify-center border-b border-border bg-card px-3 py-3 sm:px-4";
export const headerInnerClassName =
  "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between";

export function HeaderShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn(headerShellClassName, "relative z-20", className)}>{children}</div>;
}

export function HeaderTitleBlock({
  title,
  description,
}: {
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <VariantSwitch />
      </div>
      {description ? (
        <p className="mt-0.5 max-w-3xl text-xs text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}

export function HeaderTitleWithTabs({
  title,
  description,
  tabs,
}: {
  title: string;
  description?: ReactNode;
  tabs: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
      <HeaderTitleBlock title={title} description={description} />
      {tabs}
    </div>
  );
}
