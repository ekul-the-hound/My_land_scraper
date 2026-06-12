/**
 * Saved — parcels the user has flagged, with their notes. Read-only list plus
 * a detail modal.
 */
import { useState } from "react";

import { PropertyModal } from "@/components/PropertyModal";
import { QueryState } from "@/components/QueryState";
import { SavedList } from "@/components/SavedList";
import { useRemoveSaved, useSaveProperty, useSavedIds, useSavedProperties } from "@/hooks/useSaved";

export function Saved() {
  const saved = useSavedProperties();
  const savedIds = useSavedIds();
  const save = useSaveProperty();
  const remove = useRemoveSaved();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl text-field">Saved parcels</h2>
        <span className="eyebrow">{saved.data?.properties.length ?? 0} tracked</span>
      </div>

      <QueryState
        isLoading={saved.isLoading}
        isError={saved.isError}
        error={saved.error}
      >
        <SavedList
          items={saved.data?.properties ?? []}
          onOpen={setOpenId}
          onRemove={(id) => remove.mutate(id)}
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
