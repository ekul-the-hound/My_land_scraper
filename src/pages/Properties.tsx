/**
 * Properties — search/scan the source and browse results. The FilterPanel runs
 * a scan; results render as parcel cards. Saving and details are inline.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { FilterPanel, type FilterValues } from "@/components/FilterPanel";
import { PropertyCard } from "@/components/PropertyCard";
import { PropertyModal } from "@/components/PropertyModal";
import { QueryState } from "@/components/QueryState";
import { useSearchProperties } from "@/hooks/useProperties";
import { useRunScan } from "@/hooks/useScans";
import { useSaveProperty, useSavedIds } from "@/hooks/useSaved";
import type { Property, ScanConfig, SearchQuery, UnderpricedProperty } from "@/types";

type SortKey = "price" | "acres" | "underprice_score";

const SORTS: { id: SortKey; label: string }[] = [
  { id: "underprice_score", label: "Underprice score" },
  { id: "price", label: "Price" },
  { id: "acres", label: "Acreage" },
];

const PAGE_SIZE = 9;

function sortVal(p: Property | UnderpricedProperty, key: SortKey): number {
  if (key === "underprice_score")
    return "underprice_score" in p ? p.underprice_score : -1;
  return p[key];
}

export function Properties() {
  const [query, setQuery] = useState<SearchQuery | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("underprice_score");
  const [page, setPage] = useState(1);
  const search = useSearchProperties(query);
  const runScan = useRunScan();
  const save = useSaveProperty();
  const savedIds = useSavedIds();

  function apply(values: FilterValues) {
    setQuery(values.query);
    setPage(1);
    // Also record a scan so the history reflects this run.
    const cfg: ScanConfig = {
      area_name: values.query.area,
      area: values.query.area,
      area_type: values.query.area_type,
      min_acres: values.query.min_acres ?? 1,
      max_acres: values.query.max_acres ?? 1000,
      max_price: values.query.max_price ?? 1_000_000,
      discount_threshold: values.discountThreshold,
      max_drive_time_min: values.query.max_drive_time_min ?? null,
      schedule: "manual",
    };
    runScan.mutate({ area: values.query.area, config: cfg });
  }

  const results = search.data?.properties ?? [];

  const sorted = useMemo(() => {
    const copy = [...results];
    copy.sort((a, b) => sortVal(b, sort) - sortVal(a, sort));
    return copy;
  }, [results, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <FilterPanel onApply={apply} busy={search.isFetching || runScan.isPending} />
      </aside>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-field">
            {query ? `Results · ${query.area}` : "Run a scan to see listings"}
          </h2>
          <div className="flex items-center gap-2">
            {search.data && (
              <span className="eyebrow">{search.data.total_count} parcels</span>
            )}
            {results.length > 0 && (
              <>
                <label className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                    Sort
                  </span>
                  <select
                    className="rounded-sm border border-parchment-line bg-parchment px-2 py-1 font-mono text-xs focus:border-field"
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value as SortKey);
                      setPage(1);
                    }}
                  >
                    {SORTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Link to="/map" className="btn-quiet px-3 py-1 text-xs">
                  View on Map
                </Link>
              </>
            )}
          </div>
        </div>

        {query == null ? (
          <div className="sheet p-8 text-center">
            <p className="font-display text-xl text-field">No scan yet</p>
            <p className="mt-1 text-sm text-ink-faint">
              Set your area and bounds on the left, then run a scan.
            </p>
          </div>
        ) : (
          <QueryState
            isLoading={search.isLoading}
            isError={search.isError}
            error={search.error}
          >
            {results.length === 0 ? (
              <div className="sheet p-8 text-center">
                <p className="font-display text-xl text-field">No matches</p>
                <p className="mt-1 text-sm text-ink-faint">
                  Widen the acreage or price range and scan again.
                </p>
              </div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {pageItems.map((p) => (
                    <PropertyCard
                      key={p.property_id}
                      property={p}
                      saved={savedIds.has(p.property_id)}
                      onSave={(id) => save.mutate({ propertyId: id })}
                      onOpen={setOpenId}
                    />
                  ))}
                </div>

                {pageCount > 1 && (
                  <div className="mt-6 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      className="btn-quiet px-3 py-1 text-xs disabled:opacity-40"
                      onClick={() => setPage((n) => Math.max(1, n - 1))}
                      disabled={safePage <= 1}
                    >
                      ← Prev
                    </button>
                    <span className="font-mono text-xs text-ink-faint">
                      Page {safePage} of {pageCount}
                    </span>
                    <button
                      type="button"
                      className="btn-quiet px-3 py-1 text-xs disabled:opacity-40"
                      onClick={() => setPage((n) => Math.min(pageCount, n + 1))}
                      disabled={safePage >= pageCount}
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
            )}
          </QueryState>
        )}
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
