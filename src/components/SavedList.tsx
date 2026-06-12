/**
 * SavedList — renders saved parcels with their notes. Each entry reuses the
 * parcel-sheet language but adds the saved date, free-text notes, sort
 * controls, and a Remove action.
 */
import { useMemo, useState } from "react";

import type { SavedProperty } from "@/types";
import {
  formatAcres,
  formatCurrency,
  formatDate,
  formatPpa,
} from "@/utils/formatters";

type SortKey = "saved_date" | "price" | "price_per_acre" | "acres";

const SORTS: { id: SortKey; label: string }[] = [
  { id: "saved_date", label: "Recently saved" },
  { id: "price", label: "Price" },
  { id: "price_per_acre", label: "Price / acre" },
  { id: "acres", label: "Acreage" },
];

function sortValue(s: SavedProperty, key: SortKey): number {
  if (key === "saved_date") return new Date(s.saved_date).getTime();
  return s.property[key];
}

export function SavedList({
  items,
  onOpen,
  onRemove,
}: {
  items: SavedProperty[];
  onOpen?: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const [sort, setSort] = useState<SortKey>("saved_date");

  const sorted = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => sortValue(b, sort) - sortValue(a, sort));
    return copy;
  }, [items, sort]);

  if (items.length === 0) {
    return (
      <div className="sheet p-8 text-center">
        <p className="font-display text-xl text-field">No saved parcels yet</p>
        <p className="mt-1 text-sm text-ink-faint">
          Save a listing from Candidates or Properties to track it here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] text-ink-faint">
          {items.length} saved
        </p>
        <label className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
            Sort
          </span>
          <select
            className="rounded-sm border border-parchment-line bg-parchment px-2 py-1 font-mono text-xs text-ink focus:border-field"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="space-y-3">
        {sorted.map((s) => (
          <li key={s.property_id} className="sheet p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg text-field">
                  {s.property.address || "Unlisted address"}
                </h3>
                <p className="readout mt-0.5 text-xs text-ink-faint">
                  {s.property.city}, {s.property.state} · saved {formatDate(s.saved_date)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Metric label="Price" value={formatCurrency(s.property.price)} />
                <Metric label="Acres" value={formatAcres(s.property.acres)} />
                <Metric label="/ac" value={formatPpa(s.property.price_per_acre)} accent />
              </div>
            </div>

            {s.notes && (
              <p className="mt-3 border-l-2 border-stake pl-3 text-sm italic text-ink-soft">
                {s.notes}
              </p>
            )}

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="btn-quiet px-3 py-1"
                onClick={() => onOpen?.(s.property_id)}
              >
                Details
              </button>
              {onRemove && (
                <button
                  type="button"
                  className="rounded-sm border border-rose-300 px-3 py-1 font-mono text-xs text-rose-700 transition hover:bg-rose-50"
                  onClick={() => onRemove(s.property_id)}
                >
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Metric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="text-right">
      <div className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className={`readout text-sm font-medium ${accent ? "text-stake" : "text-ink"}`}>
        {value}
      </div>
    </div>
  );
}
