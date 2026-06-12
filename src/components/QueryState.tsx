/**
 * QueryState — uniform loading / error rendering for query-backed sections,
 * in the interface's own voice (errors explain and direct, never apologize).
 */
import type { ReactNode } from "react";

export function QueryState({
  isLoading,
  isError,
  error,
  children,
  loadingLabel = "Reading the plat…",
}: {
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  children: ReactNode;
  loadingLabel?: string;
}) {
  if (isLoading) {
    return (
      <div className="sheet p-8 text-center">
        <p className="readout animate-pulse text-sm text-ink-faint">
          {loadingLabel}
        </p>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="sheet border-stake/40 p-6">
        <p className="font-display text-lg text-stake-deep">Couldn't load this view</p>
        <p className="mt-1 font-mono text-sm text-ink-soft">
          {(error as Error)?.message ??
            "The data source didn't respond. Check the bridge and try again."}
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
