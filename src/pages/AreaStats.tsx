/**
 * AreaStats — price-per-acre statistics across several tracked areas. Each
 * area gets its own AreaStatsPanel (fetched by a small child so hooks stay at
 * the top level), plus an "Add area" control and a compact compare table.
 * The scan history sits alongside for context on how the data was gathered.
 */
import { useCallback, useEffect, useState } from "react";

import { AreaStatsPanel } from "@/components/AreaStatsPanel";
import { QueryState } from "@/components/QueryState";
import { ScanHistory } from "@/components/ScanHistory";
import { useAreaStats } from "@/hooks/useProperties";
import { useScanHistory } from "@/hooks/useScans";
import type { AreaStats as AreaStatsModel } from "@/types";
import { formatPpa } from "@/utils/formatters";

const TYPES = ["residential_land", "farm", "recreational", "timber"];
const DEFAULT_AREAS = ["Smith County", "Tyler"];

export function AreaStats() {
  const [areas, setAreas] = useState<string[]>(DEFAULT_AREAS);
  const [type, setType] = useState("residential_land");
  const [draft, setDraft] = useState("");
  const scans = useScanHistory();

  // Lift each area's stats up so the compare table can read them.
  const [statsByArea, setStatsByArea] = useState<Record<string, AreaStatsModel>>(
    {},
  );
  const report = useCallback(
    (area: string, stats: AreaStatsModel) =>
      setStatsByArea((prev) =>
        prev[area] === stats ? prev : { ...prev, [area]: stats },
      ),
    [],
  );

  function addArea() {
    const a = draft.trim();
    if (a && !areas.some((x) => x.toLowerCase() === a.toLowerCase())) {
      setAreas((prev) => [...prev, a]);
    }
    setDraft("");
  }

  function removeArea(a: string) {
    setAreas((prev) => prev.filter((x) => x !== a));
    setStatsByArea((prev) => {
      const next = { ...prev };
      delete next[a];
      return next;
    });
  }

  const compareRows = areas
    .map((a) => statsByArea[a])
    .filter((s): s is AreaStatsModel => Boolean(s) && s.sample_size > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        {/* Controls: type + add area */}
        <div className="sheet flex flex-wrap items-end gap-3 p-4">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              Property type
            </span>
            <select
              className="rounded-sm border border-parchment-line bg-parchment px-3 py-2 font-mono text-sm focus:border-field"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="block flex-1">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              Add area
            </span>
            <input
              className="w-full rounded-sm border border-parchment-line bg-parchment px-3 py-2 font-mono text-sm focus:border-field"
              value={draft}
              placeholder="e.g. Gregg County"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addArea()}
            />
          </label>
          <button type="button" className="btn-stake" onClick={addArea}>
            Add area
          </button>
        </div>

        {/* Compare view */}
        {compareRows.length > 1 && (
          <div className="sheet overflow-hidden">
            <p className="eyebrow border-b border-parchment-line px-4 py-3">
              Compare areas
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-parchment-line text-left font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                    <th className="px-4 py-2">Area</th>
                    <th className="px-4 py-2 text-right">Avg /ac</th>
                    <th className="px-4 py-2 text-right">Median</th>
                    <th className="px-4 py-2 text-right">Min</th>
                    <th className="px-4 py-2 text-right">Max</th>
                    <th className="px-4 py-2 text-right">Comps</th>
                  </tr>
                </thead>
                <tbody>
                  {compareRows.map((s) => (
                    <tr
                      key={s.area_name}
                      className="border-b border-parchment-line/60 last:border-0"
                    >
                      <td className="px-4 py-2 font-display text-field">
                        {s.area_name}
                      </td>
                      <td className="readout px-4 py-2 text-right text-stake">
                        {formatPpa(s.avg_price_per_acre)}
                      </td>
                      <td className="readout px-4 py-2 text-right">
                        {formatPpa(s.median_price_per_acre)}
                      </td>
                      <td className="readout px-4 py-2 text-right">
                        {formatPpa(s.min_price_per_acre)}
                      </td>
                      <td className="readout px-4 py-2 text-right">
                        {formatPpa(s.max_price_per_acre)}
                      </td>
                      <td className="readout px-4 py-2 text-right text-ink-faint">
                        {s.sample_size}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* One panel per area */}
        {areas.length === 0 ? (
          <div className="sheet p-8 text-center">
            <p className="font-display text-xl text-field">No areas tracked</p>
            <p className="mt-1 text-sm text-ink-faint">
              Add an area above to compute its price statistics.
            </p>
          </div>
        ) : (
          areas.map((area) => (
            <AreaStatsCard
              key={`${area}:${type}`}
              area={area}
              type={type}
              onLoaded={report}
              onRemove={() => removeArea(area)}
            />
          ))
        )}
      </div>

      <aside className="space-y-4">
        <h2 className="font-display text-xl text-field">Scan history</h2>
        <QueryState
          isLoading={scans.isLoading}
          isError={scans.isError}
          error={scans.error}
        >
          <ScanHistory scans={scans.data ?? []} />
        </QueryState>
      </aside>
    </div>
  );
}

/** Fetches one area's stats and reports them upward for the compare table. */
function AreaStatsCard({
  area,
  type,
  onLoaded,
  onRemove,
}: {
  area: string;
  type: string;
  onLoaded: (area: string, stats: AreaStatsModel) => void;
  onRemove: () => void;
}) {
  const stats = useAreaStats(area, type);

  // Report stats up once they arrive, so the compare table can read them.
  const data = stats.data?.stats;
  useEffect(() => {
    if (data) onLoaded(area, data);
  }, [area, data, onLoaded]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-3 top-3 z-10 font-mono text-[11px] text-ink-faint transition hover:text-rose-700"
        aria-label={`Remove ${area}`}
      >
        Remove
      </button>
      <QueryState
        isLoading={stats.isLoading}
        isError={stats.isError}
        error={stats.error}
      >
        {stats.data && <AreaStatsPanel stats={stats.data.stats} />}
      </QueryState>
    </div>
  );
}
