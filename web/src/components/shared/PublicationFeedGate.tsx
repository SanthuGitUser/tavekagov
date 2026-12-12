import type { ReactNode } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { PageLoading } from "@/components/shared/PageLoading";

/** Shows a spinner or an error until a publication feed is ready (see usePublicationFeed). */
export function PublicationFeedGate({
  loading,
  error,
  label,
  children,
}: {
  loading: boolean;
  error: string | null;
  label?: string;
  children: ReactNode;
}) {
  if (loading) {
    return <PageLoading className="flex-1" label={label ?? "Loading data…"} />;
  }
  if (error) {
    return <ErrorState message={error} />;
  }
  return <>{children}</>;
}
