/**
 * Hooks for automated/scheduled scans.
 *
 * The Python scheduler service owns scheduled scans; the HTTP bridge exposes
 * them as get/upsert/remove/run tools. All mutations invalidate the scheduled
 * list (and scan history + notifications, which a run can change).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys, useMCP } from "./useMCP";
import type { ScheduledScanInput } from "@/types";

/** Fetch all scheduled scans. */
export function useScheduledScans() {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.scheduledScans,
    queryFn: () => mcp.getScheduledScans(),
  });
}

function useScheduledInvalidation() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.scheduledScans });
    qc.invalidateQueries({ queryKey: ["scanHistory"] });
    qc.invalidateQueries({ queryKey: queryKeys.notifications });
    qc.invalidateQueries({ queryKey: ["candidates"] });
  };
}

/** Create or update a scheduled scan. Call as `mutate(input)`. */
export function useUpsertScheduledScan() {
  const mcp = useMCP();
  const invalidate = useScheduledInvalidation();
  return useMutation({
    mutationFn: (input: ScheduledScanInput) => mcp.upsertScheduledScan(input),
    onSuccess: invalidate,
  });
}

/** Delete a scheduled scan. Call as `mutate(scanId)`. */
export function useRemoveScheduledScan() {
  const mcp = useMCP();
  const invalidate = useScheduledInvalidation();
  return useMutation({
    mutationFn: (scanId: string) => mcp.removeScheduledScan(scanId),
    onSuccess: invalidate,
  });
}

/** Toggle a scheduled scan's enabled flag (re-uses upsert). */
export function useToggleScheduledScan() {
  const mcp = useMCP();
  const invalidate = useScheduledInvalidation();
  return useMutation({
    mutationFn: (input: ScheduledScanInput) => mcp.upsertScheduledScan(input),
    onSuccess: invalidate,
  });
}

/** Run a scheduled scan now. Call as `mutate(scanId)`. */
export function useRunScheduledScan() {
  const mcp = useMCP();
  const invalidate = useScheduledInvalidation();
  return useMutation({
    mutationFn: (scanId: string) => mcp.runScheduledScan(scanId),
    onSuccess: invalidate,
  });
}
