/**
 * Map — geographic view of candidate parcels. The sidebar carries a compact
 * FilterPanel (scopes candidates by area), drawn-region stats, and a list
 * synced to the map viewport with quick-save. The map itself supports layer
 * filters, clustering, drawing tools, and place search.
 */
import { useMemo, useState } from "react";

import { FilterPanel, type FilterValues } from "@/components/FilterPanel";
import { MapView, type RegionStats } from "@/components/MapView";
import { PropertyModal } from "@/components/PropertyModal";
import { QueryState } from "@/components/QueryState";
import { ScoreGauge } from "@/components/ScoreGauge";
import { useCandidates, useMapMarkers } from "@/hooks/useProperties";
import { useSaveProperty, useSavedIds } from "@/hooks/useSaved";
import { useScheduledScans } from "@/hooks/useScheduledScans";
import { formatAcres, formatCurrency, formatPpa } from "@/utils/formatters";

export function Map() {
  const [area, setArea] = useState<string | undefined>(undefined);
  const candidates = useCandidates(area);
  const ids = useMemo(
    () => (candidates.data?.properties ?? []).map((p) => p.property_id),
    [candidates.data],
  );
  const markers = useMapMarkers(ids);
  const savedIds = useSavedIds();
  const save = useSaveProperty();
  const scheduled = useScheduledScans();
  const [openId, setOpenId] = useState<string | null>(null);
  const [viewportIds, setViewportIds] = useState<string[] | null>(null);
  const [region, setRegion] = useState<RegionStats | null>(null);

  const list = markers.data?.markers ?? [];

  // Sidebar list = markers within the current viewport (null => show all).
  const inView = useMemo(() => {
    if (viewportIds == null) return list;
    const set = new Set(viewportIds);
    return list.filter((m) => set.has(m.property_id));
  }, [list, viewportIds]);

  // Autosuggest the geocode box from tracked + scheduled area names.
  const savedAreas = useMemo(() => {
    const names = new Set<string>();
    for (const m of list) if (m.label) names.add(m.label);
    for (const s of scheduled.data ?? []) names.add(s.area_name);
    // Prefer recognizable area names over price labels.
    return [...new Set((scheduled.data ?? []).map((s) => s.area_name))].length
      ? [...new Set((scheduled.data ?? []).map((s) => s.area_name))]
      : ["Smith County", "Tyler", "Gregg County"];
  }, [list, scheduled.data]);

  function apply(values: FilterValues) {
    setArea(values.query.area.trim() || undefined);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-field">Parcel map</h2>
          <p className="mt-1 text-sm text-ink-faint">
            Stakes are colored by how far below market they sit; ringed stakes
            are saved. Draw a circle or polygon to get stats for a region.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Legend color="#3E7C4A" label="≥20% under" />
          <Legend color="#D9A441" label="10–20%" />
          <Legend color="#B84E2A" label="Not under" />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Sidebar */}
        <aside className="space-y-4 lg:max-h-[80vh] lg:overflow-y-auto lg:pr-1">
          <FilterPanel
            onApply={apply}
            applyLabel="Filter map"
            busy={candidates.isFetching || markers.isFetching}
          />

          {region && (
            <div className="sheet p-4">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Drawn region</p>
                <span className="pill">{region.count} parcels</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <Stat label="Avg /ac" value={formatPpa(region.avg_price_per_acre)} accent />
                <Stat label="Median" value={formatPpa(region.median_price_per_acre)} />
                <Stat label="Min" value={formatPpa(region.min_price_per_acre)} />
                <Stat label="Max" value={formatPpa(region.max_price_per_acre)} />
              </dl>
            </div>
          )}

          <div className="sheet">
            <p className="eyebrow border-b border-parchment-line px-4 py-3">
              {inView.length} parcels{viewportIds != null ? " in view" : ""}
            </p>
            <QueryState
              isLoading={candidates.isLoading || markers.isLoading}
              isError={candidates.isError || markers.isError}
              error={candidates.error ?? markers.error}
            >
              {inView.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-ink-faint">
                  No parcels in view. Pan out or widen the filter.
                </p>
              ) : (
                <ul className="divide-y divide-parchment-line">
                  {inView.map((m) => {
                    const isSaved = savedIds.has(m.property_id);
                    return (
                      <li
                        key={m.property_id}
                        className="flex items-center justify-between gap-2 px-4 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenId(m.property_id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="min-w-0">
                            <p className="readout truncate text-sm text-ink">
                              {formatCurrency(m.price)}
                              <span className="text-ink-faint">
                                {" "}
                                · {formatAcres(m.acres)}
                              </span>
                            </p>
                            <p className="font-mono text-[11px] text-ink-faint">
                              {formatPpa(m.price_per_acre)}
                            </p>
                          </div>
                          {m.underprice_score != null && (
                            <ScoreGauge score={m.underprice_score} size={32} />
                          )}
                        </button>
                        <button
                          type="button"
                          className={isSaved ? "btn-quiet px-2 py-1 text-[11px]" : "btn-stake px-2 py-1 text-[11px]"}
                          onClick={() =>
                            save.mutate({ propertyId: m.property_id })
                          }
                          disabled={isSaved}
                          aria-pressed={isSaved}
                        >
                          {isSaved ? "Saved" : "Save"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </QueryState>
          </div>
        </aside>

        {/* Map */}
        <QueryState
          isLoading={candidates.isLoading || markers.isLoading}
          isError={candidates.isError || markers.isError}
          error={candidates.error ?? markers.error}
        >
          <div className="sheet overflow-hidden p-1">
            <MapView
              markers={list}
              onSelect={setOpenId}
              className="h-[80vh]"
              savedAreas={savedAreas}
              onViewportChange={setViewportIds}
              onRegionStats={setRegion}
            />
          </div>
        </QueryState>
      </div>

      {openId && (
        <PropertyModal
          propertyId={openId}
          saved={savedIds.has(openId)}
          onSave={(id) => save.mutate({ propertyId: id })}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 font-mono text-[11px] text-ink-faint">
      <span
        className="inline-block h-3 w-3 rounded-full"
        style={{ background: color }}
      />
      {label}
    </span>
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
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </dt>
      <dd className={`readout ${accent ? "text-stake" : "text-ink"}`}>{value}</dd>
    </div>
  );
}
