/**
 * FilterPanel — the search/scan control surface. Emits a SearchQuery plus the
 * derived scan knobs (discount threshold, drive time). Designed to read like a
 * survey order form: labeled fields, mono inputs, one stake action.
 */
import { useState } from "react";

import type { SearchQuery } from "@/types";

export interface FilterValues {
  query: SearchQuery;
  discountThreshold: number;
  maxDriveTimeMin: number;
  underpricedOnly: boolean;
}

const DEFAULTS = {
  area: "Smith County",
  areaType: "county" as string,
  minAcres: 5,
  maxAcres: 50,
  maxPrice: 250000,
  propType: "residential_land",
  discount: 0.2,
  driveTime: 30,
  underpricedOnly: false,
};

const PROPERTY_TYPES = [
  "residential_land",
  "farm",
  "recreational",
  "timber",
] as const;

const AREA_TYPES = ["county", "city", "outskirts", "radius"] as const;

export function FilterPanel({
  initial,
  onApply,
  busy = false,
  applyLabel = "Run scan",
}: {
  initial?: Partial<FilterValues>;
  onApply: (values: FilterValues) => void;
  busy?: boolean;
  applyLabel?: string;
}) {
  const [area, setArea] = useState(initial?.query?.area ?? DEFAULTS.area);
  const [areaType, setAreaType] = useState(
    initial?.query?.area_type ?? DEFAULTS.areaType,
  );
  const [minAcres, setMinAcres] = useState(
    initial?.query?.min_acres ?? DEFAULTS.minAcres,
  );
  const [maxAcres, setMaxAcres] = useState(
    initial?.query?.max_acres ?? DEFAULTS.maxAcres,
  );
  const [maxPrice, setMaxPrice] = useState(
    initial?.query?.max_price ?? DEFAULTS.maxPrice,
  );
  const [propType, setPropType] = useState<string>(DEFAULTS.propType);
  const [discount, setDiscount] = useState(
    initial?.discountThreshold ?? DEFAULTS.discount,
  );
  const [driveTime, setDriveTime] = useState(
    initial?.maxDriveTimeMin ?? DEFAULTS.driveTime,
  );
  const [underpricedOnly, setUnderpricedOnly] = useState(
    initial?.underpricedOnly ?? DEFAULTS.underpricedOnly,
  );

  function apply() {
    onApply({
      query: {
        area: area.trim(),
        area_type: areaType,
        min_acres: minAcres || null,
        max_acres: maxAcres || null,
        max_price: maxPrice || null,
        min_price: null,
        property_types: [propType],
        radius_miles: null,
        max_drive_time_min: areaType === "outskirts" ? driveTime : null,
      },
      discountThreshold: discount,
      maxDriveTimeMin: driveTime,
      underpricedOnly,
    });
  }

  function reset() {
    setArea(DEFAULTS.area);
    setAreaType(DEFAULTS.areaType);
    setMinAcres(DEFAULTS.minAcres);
    setMaxAcres(DEFAULTS.maxAcres);
    setMaxPrice(DEFAULTS.maxPrice);
    setPropType(DEFAULTS.propType);
    setDiscount(DEFAULTS.discount);
    setDriveTime(DEFAULTS.driveTime);
    setUnderpricedOnly(DEFAULTS.underpricedOnly);
  }

  return (
    <div className="sheet p-5">
      <p className="eyebrow mb-4">Scan parameters</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Area" span2>
          <input
            className={inputCls}
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="e.g. Smith County or Tyler"
          />
        </Labeled>

        <Labeled label="Area type">
          <select
            className={inputCls}
            value={areaType}
            onChange={(e) => setAreaType(e.target.value)}
          >
            {AREA_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Labeled>

        <Labeled label="Property type">
          <select
            className={inputCls}
            value={propType}
            onChange={(e) => setPropType(e.target.value)}
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </Labeled>

        <Labeled label="Min acres">
          <input
            type="number"
            min={0}
            className={inputCls}
            value={minAcres}
            onChange={(e) => setMinAcres(Number(e.target.value))}
          />
        </Labeled>

        <Labeled label="Max acres">
          <input
            type="number"
            min={0}
            className={inputCls}
            value={maxAcres}
            onChange={(e) => setMaxAcres(Number(e.target.value))}
          />
        </Labeled>

        <Labeled label="Max price" span2>
          <input
            type="number"
            min={0}
            step={5000}
            className={inputCls}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
          />
        </Labeled>

        <Labeled label={`Discount threshold · ${Math.round(discount * 100)}%`} span2>
          <input
            type="range"
            min={0}
            max={0.6}
            step={0.05}
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className="w-full accent-stake"
          />
        </Labeled>

        {areaType === "outskirts" && (
          <Labeled label={`Max drive time · ${driveTime} min`} span2>
            <input
              type="range"
              min={5}
              max={90}
              step={5}
              value={driveTime}
              onChange={(e) => setDriveTime(Number(e.target.value))}
              className="w-full accent-stake"
            />
          </Labeled>
        )}

        <label className="flex cursor-pointer items-center gap-2 sm:col-span-2">
          <input
            type="checkbox"
            checked={underpricedOnly}
            onChange={(e) => setUnderpricedOnly(e.target.checked)}
            className="h-4 w-4 accent-stake"
          />
          <span className="font-mono text-[11px] uppercase tracking-wide text-ink">
            Underpriced only
          </span>
        </label>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          className="btn-quiet flex-1"
          onClick={reset}
          disabled={busy}
        >
          Reset
        </button>
        <button
          type="button"
          className="btn-stake flex-[2]"
          onClick={apply}
          disabled={busy || area.trim().length === 0}
        >
          {busy ? "Scanning…" : applyLabel}
        </button>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-parchment-line bg-parchment px-3 py-2 " +
  "font-mono text-sm text-ink placeholder:text-ink-faint focus:border-field";

function Labeled({
  label,
  span2 = false,
  children,
}: {
  label: string;
  span2?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${span2 ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </span>
      {children}
    </label>
  );
}
