/**
 * Saved-property hooks.
 *
 * Both mutations invalidate the saved list and the candidate lists, since a
 * property's saved state determines whether it appears as a candidate.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys, useMCP } from "./useMCP";

/** Fetch all saved properties (with notes + full property data). */
export function useSavedProperties() {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.saved,
    queryFn: () => mcp.getSavedProperties(),
  });
}

/**
 * Save (or update notes on) a property. Call the returned mutation as
 * `mutate({ propertyId, notes })`.
 */
export function useSaveProperty() {
  const mcp = useMCP();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      propertyId,
      notes,
    }: {
      propertyId: string;
      notes?: string;
    }) => mcp.saveProperty(propertyId, notes ?? ""),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.saved });
      qc.invalidateQueries({ queryKey: ["candidates"] });
    },
  });
}

/**
 * Remove a property from the saved list. Call as `mutate(propertyId)`.
 *
 * Note: the backend has SavedPropertyRepository.remove(), but mcp_server.py
 * doesn't expose it as a tool yet — the HTTP bridge needs a `remove_saved`
 * tool. Until then the mock client handles it locally.
 */
export function useRemoveSaved() {
  const mcp = useMCP();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (propertyId: string) => mcp.removeSaved(propertyId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.saved });
      qc.invalidateQueries({ queryKey: ["candidates"] });
    },
  });
}

/** Convenience: set of saved property_ids for quick membership checks. */
export function useSavedIds(): Set<string> {
  const { data } = useSavedProperties();
  return new Set((data?.properties ?? []).map((s) => s.property_id));
}
