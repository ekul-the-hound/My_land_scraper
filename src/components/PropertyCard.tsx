/**
 * PropertyCard — a single listing rendered as a parcel sheet. Shows price,
 * acreage, price-per-acre, location, and (when scored) the underprice gauge.
 * Save and Details are the two actions.
 */
import type { Property, UnderpricedProperty } from "@/types";
import {
  formatAcres,
  formatCoords,
  formatCurrency,
  formatDiscount,
  formatPpa,
  formatPropertyType,
  scoreBand,
} from "@/utils/formatters";
import { ScoreGauge } from "./ScoreGauge";

type Scored = Property | UnderpricedProperty;

function isScored(p: Scored): p is UnderpricedProperty {
  return "underprice_score" in p;
}

/** Red/yellow/green band classes for the underprice score badge. */
const BADGE_CLASS: Record<ReturnType<typeof scoreBand>, string> = {
  hot: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  fair: "bg-amber-50 text-amber-800 ring-amber-300",
  low: "bg-rose-50 text-rose-700 ring-rose-300",
};

function ScoreBadge({ score }: { score: number }) {
  const band = scoreBand(score);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ${BADGE_CLASS[band]}`}
      title={`Underprice score ${Math.round(score)} / 100`}
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {Math.round(score)}
    </span>
  );
}

export function PropertyCard({
  property,
  saved = false,
  onSave,
  onOpen,
}: {
  property: Scored;
  saved?: boolean;
  onSave?: (id: string) => void;
  onOpen?: (id: string) => void;
}) {
  const scored = isScored(property);

  return (
    <article className="sheet group flex flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-parchment-line px-4 pt-4 pb-3">
        <div className="min-w-0">
          <p className="eyebrow">{formatPropertyType(property.property_type)}</p>
          <h3 className="mt-1 truncate font-display text-xl text-field">
            {property.address || "Unlisted address"}
          </h3>
          <p className="readout mt-0.5 text-xs text-ink-faint">
            {property.city}, {property.state} · {formatCoords(property.lat, property.lon)}
          </p>
        </div>
        {scored && (
          <div className="flex flex-col items-end gap-1.5">
            <ScoreBadge score={property.underprice_score} />
            <ScoreGauge score={property.underprice_score} size={52} />
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-px bg-parchment-line">
        <Stat label="Price" value={formatCurrency(property.price)} />
        <Stat label="Acreage" value={formatAcres(property.acres)} />
        <Stat label="Per acre" value={formatPpa(property.price_per_acre)} accent />
      </div>

      {scored && (
        <div className="flex items-center justify-between border-t border-parchment-line px-4 py-2">
          <span className="pill" data-band={property.discount_percentage <= 0}>
            {formatDiscount(property.discount_percentage)}
          </span>
          {property.is_outskirts && <span className="pill">Outskirts</span>}
        </div>
      )}

      {property.amenities.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 py-3">
          {property.amenities.slice(0, 4).map((a) => (
            <span key={a} className="pill">
              {a}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex gap-2 border-t border-parchment-line p-3">
        <button
          type="button"
          className="btn-quiet flex-1"
          onClick={() => onOpen?.(property.property_id)}
        >
          Details
        </button>
        <button
          type="button"
          className={saved ? "btn-quiet flex-1" : "btn-stake flex-1"}
          onClick={() => onSave?.(property.property_id)}
          aria-pressed={saved}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>
    </article>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-parchment px-4 py-3">
      <div className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div
        className={`readout mt-0.5 text-sm font-medium ${accent ? "text-stake" : "text-ink"}`}
      >
        {value}
      </div>
    </div>
  );
}
