/**
 * AreaStatsPanel — price-per-acre statistics for an area, drawn as a survey
 * scale: a horizontal range from min to max with median and average ticks, so
 * you can read at a glance where the market sits.
 */
import type { AreaStats } from "@/types";
import { formatDate, formatPpa } from "@/utils/formatters";

export function AreaStatsPanel({ stats }: { stats: AreaStats }) {
  const empty = stats.sample_size === 0;
  const span = Math.max(1, stats.max_price_per_acre - stats.min_price_per_acre);
  const pos = (v: number) =>
    `${((v - stats.min_price_per_acre) / span) * 100}%`;

  return (
    <div className="sheet p-5">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="eyebrow">Area statistics</p>
          <h3 className="mt-1 font-display text-xl text-field">{stats.area_name}</h3>
        </div>
        <span className="pill">{stats.sample_size} comps</span>
      </div>

      {empty ? (
        <p className="mt-4 text-sm text-ink-faint">
          No comparable listings recorded for this area yet. Run a scan to
          populate it.
        </p>
      ) : (
        <>
          <div className="mt-6 mb-2 flex justify-between font-mono text-[11px] text-ink-faint">
            <span>{formatPpa(stats.min_price_per_acre)}</span>
            <span>{formatPpa(stats.max_price_per_acre)}</span>
          </div>
          {/* range scale */}
          <div className="relative h-2 rounded-full bg-parchment-dim">
            <div
              className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-sky"
              style={{ left: pos(stats.median_price_per_acre) }}
              title={`Median ${formatPpa(stats.median_price_per_acre)}`}
            />
            <div
              className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-stake"
              style={{ left: pos(stats.avg_price_per_acre) }}
              title={`Average ${formatPpa(stats.avg_price_per_acre)}`}
            />
          </div>
          <div className="mt-2 flex gap-4 font-mono text-[11px]">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 bg-sky" /> median{" "}
              {formatPpa(stats.median_price_per_acre)}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 bg-stake" /> avg{" "}
              {formatPpa(stats.avg_price_per_acre)}
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-parchment-line bg-parchment-line sm:grid-cols-4">
            <Stat label="Average" value={formatPpa(stats.avg_price_per_acre)} accent />
            <Stat label="Median" value={formatPpa(stats.median_price_per_acre)} />
            <Stat label="Std dev" value={formatPpa(stats.std_dev_price_per_acre)} />
            <Stat label="Listings" value={String(stats.total_listings)} />
          </dl>

          <p className="mt-3 font-mono text-[11px] text-ink-faint">
            Computed {formatDate(stats.date_computed)}
          </p>
        </>
      )}
    </div>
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
      <div className={`readout mt-0.5 text-sm font-medium ${accent ? "text-stake" : "text-ink"}`}>
        {value}
      </div>
    </div>
  );
}
