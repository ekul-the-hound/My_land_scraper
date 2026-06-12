/**
 * Candidates — ranked scored parcels, optionally scoped to an area. The area
 * input re-runs scoring against that area's comps.
 */
import { useState } from "react";

import { CandidatesList } from "@/components/CandidatesList";
import { PropertyModal } from "@/components/PropertyModal";
import { QueryState } from "@/components/QueryState";
import { useCandidates } from "@/hooks/useProperties";
import { useSaveProperty, useSavedIds } from "@/hooks/useSaved";

export function Candidates() {
  const [area, setArea] = useState("");
  const [submitted, setSubmitted] = useState<string | undefined>(undefined);
  const candidates = useCandidates(submitted);
  const save = useSaveProperty();
  const savedIds = useSavedIds();
  const [openId, setOpenId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const visible = (candidates.data?.properties ?? []).filter(
    (p) => !dismissed.has(p.property_id),
  );
  const unsavedVisible = visible.filter((p) => !savedIds.has(p.property_id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-field">Candidates</h2>
          <p className="mt-1 text-sm text-ink-faint">
            Every known parcel, scored against its own area's comps.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              Filter by area
            </span>
            <input
              className="w-56 rounded-sm border border-parchment-line bg-parchment px-3 py-2 font-mono text-sm focus:border-field"
              value={area}
              placeholder="all areas"
              onChange={(e) => setArea(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && setSubmitted(area.trim() || undefined)
              }
            />
          </label>
          <button
            type="button"
            className="btn-quiet"
            onClick={() => setSubmitted(area.trim() || undefined)}
          >
            Apply
          </button>
          {unsavedVisible.length > 0 && (
            <button
              type="button"
              className="btn-stake"
              onClick={() =>
                unsavedVisible.forEach((p) =>
                  save.mutate({ propertyId: p.property_id }),
                )
              }
              disabled={save.isPending}
              title={`Save all ${unsavedVisible.length} visible candidates`}
            >
              Save all ({unsavedVisible.length})
            </button>
          )}
        </div>
      </div>

      <QueryState
        isLoading={candidates.isLoading}
        isError={candidates.isError}
        error={candidates.error}
      >
        <CandidatesList
          items={visible}
          savedIds={savedIds}
          onSave={(id) => save.mutate({ propertyId: id })}
          onOpen={setOpenId}
          onDismiss={(id) =>
            setDismissed((prev) => new Set(prev).add(id))
          }
        />
      </QueryState>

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
