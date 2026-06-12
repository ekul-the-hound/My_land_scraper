/**
 * CandidatesList — ranked grid of scored candidates (highest underprice score
 * first). Thin wrapper over PropertyCard that adds rank markers, since the
 * candidate list genuinely is an ordered ranking.
 */
import type { UnderpricedProperty } from "@/types";
import { PropertyCard } from "./PropertyCard";

export function CandidatesList({
  items,
  savedIds,
  onSave,
  onOpen,
  onDismiss,
}: {
  items: UnderpricedProperty[];
  savedIds: Set<string>;
  onSave?: (id: string) => void;
  onOpen?: (id: string) => void;
  onDismiss?: (id: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="sheet p-8 text-center">
        <p className="font-display text-xl text-field">No candidates ranked</p>
        <p className="mt-1 text-sm text-ink-faint">
          Run a scan or widen the area to surface scored parcels.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((p, i) => (
        <div key={p.property_id} className="relative">
          <span
            className="absolute -left-2 -top-2 z-10 grid h-7 w-7 place-items-center
              rounded-full bg-field font-mono text-xs font-bold text-parchment shadow-plat"
            aria-hidden
          >
            {i + 1}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={() => onDismiss(p.property_id)}
              className="absolute -right-2 -top-2 z-10 grid h-6 w-6 place-items-center
                rounded-full border border-parchment-line bg-parchment font-mono text-xs
                text-ink-faint shadow-plat transition hover:text-rose-700"
              aria-label="Dismiss candidate"
              title="Dismiss"
            >
              ✕
            </button>
          )}
          <PropertyCard
            property={p}
            saved={savedIds.has(p.property_id)}
            onSave={onSave}
            onOpen={onOpen}
          />
        </div>
      ))}
    </div>
  );
}
