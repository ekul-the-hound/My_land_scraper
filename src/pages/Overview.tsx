/**
 * Overview — the landing page. Opens with the most characteristic thing in
 * this product's world: how far the best candidate sits below market, stated
 * plainly, with supporting metrics and the top-ranked parcels beneath.
 */
import { useMemo, useState } from "react";

import { AreaStatsPanel } from "@/components/AreaStatsPanel";
import { CandidatesList } from "@/components/CandidatesList";
import { MapView } from "@/components/MapView";
import { PropertyModal } from "@/components/PropertyModal";
import { QueryState } from "@/components/QueryState";
import { SummaryCards, type SummaryMetric } from "@/components/SummaryCards";
import { useAreaStats, useCandidates, useMapMarkers } from "@/hooks/useProperties";
import { useSaveProperty, useSavedIds, useSavedProperties } from "@/hooks/useSaved";
import { Link, useNavigate } from "react-router-dom";

import { ScanHistory } from "@/components/ScanHistory";
import { useScanHistory } from "@/hooks/useScans";
import { formatDiscount, formatPpa } from "@/utils/formatters";

const HOME_AREA = "Smith County";

export function Overview() {
  const candidates = useCandidates();
  const stats = useAreaStats(HOME_AREA);
  const saved = useSavedProperties();
  const scans = useScanHistory();
  const savedIds = useSavedIds();
  const save = useSaveProperty();
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);

  const top = candidates.data?.properties ?? [];
  const best = top[0];
  const recent = top.slice(0, 10);
  const ids = useMemo(() => top.map((p) => p.property_id), [top]);
  const markers = useMapMarkers(ids);
  const underpricedCount = top.filter((p) => p.underprice_score >= 50).length;
  const areasTracked = new Set(
    top.map((p) => p.area_name ?? p.city).filter(Boolean),
  ).size;

  const metrics: SummaryMetric[] = [
    {
      label: "Total Properties",
      value: String(top.length),
      note: `in ${HOME_AREA}`,
      to: "/properties",
    },
    {
      label: "Underpriced Deals",
      value: String(underpricedCount),
      note: best ? `best score ${Math.round(best.underprice_score)}` : "run a scan",
      accent: true,
      to: "/candidates",
    },
    {
      label: "Saved",
      value: String(saved.data?.properties.length ?? 0),
      note: "tracked parcels",
      to: "/saved",
    },
    {
      label: "Areas Tracked",
      value: String(areasTracked || 1),
      note: stats.data ? `avg ${formatPpa(stats.data.stats.avg_price_per_acre)}` : undefined,
      to: "/stats",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero: the thesis of the product, stated as a sentence. */}
      <section className="sheet overflow-hidden">
        <div className="bg-field px-6 py-8 text-parchment sm:px-10 sm:py-12">
          <p className="eyebrow !text-parchment/70">{HOME_AREA} · East Texas</p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl leading-tight sm:text-5xl">
            {best ? (
              <>
                The strongest parcel here is{" "}
                <span className="text-stake-glow">
                  {formatDiscount(best.discount_percentage).replace(" avg", "")}
                </span>{" "}
                market price per acre.
              </>
            ) : (
              <>Stake out underpriced land before anyone else does.</>
            )}
          </h1>
          <p className="mt-4 max-w-xl font-mono text-sm text-parchment/70">
            Scored against {stats.data?.stats.sample_size ?? 0} comparable
            listings in the area. Save the ones worth a closer look.
          </p>
        </div>
      </section>

      <SummaryCards metrics={metrics} />

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl text-field">All parcels</h2>
          <Link to="/map" className="eyebrow hover:text-stake">
            Open full map →
          </Link>
        </div>
        <QueryState
          isLoading={candidates.isLoading || markers.isLoading}
          isError={candidates.isError || markers.isError}
          error={candidates.error ?? markers.error}
        >
          <div className="sheet overflow-hidden p-1">
            <MapView
              markers={markers.data?.markers ?? []}
              onSelect={setOpenId}
              className="h-[46vh]"
            />
          </div>
        </QueryState>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl text-field">Recent properties</h2>
          <span className="eyebrow">Top {recent.length} by score</span>
        </div>
        <QueryState
          isLoading={candidates.isLoading}
          isError={candidates.isError}
          error={candidates.error}
        >
          <CandidatesList
            items={recent}
            savedIds={savedIds}
            onSave={(id) => save.mutate({ propertyId: id })}
            onOpen={setOpenId}
          />
        </QueryState>
      </section>

      <section>
        <QueryState
          isLoading={stats.isLoading}
          isError={stats.isError}
          error={stats.error}
        >
          {stats.data && <AreaStatsPanel stats={stats.data.stats} />}
        </QueryState>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl text-field">Recent scans</h2>
          <span className="eyebrow">Tap to view in Area Stats</span>
        </div>
        <QueryState
          isLoading={scans.isLoading}
          isError={scans.isError}
          error={scans.error}
        >
          <ScanHistory
            scans={(scans.data ?? []).slice(0, 3)}
            onSelect={() => navigate("/stats")}
          />
        </QueryState>
      </section>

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
