/**
 * Scan hooks.
 *
 * `useRunScan` triggers an area scan and invalidates everything a scan can
 * change. `useScanHistory` and `useScheduledScans` are reads. The backend
 * stores scans via ScanRepository and carries a `schedule` on ScanConfig, but
 * neither history nor scheduled scans is an MCP tool yet — the HTTP bridge is
 * expected to expose `get_scan_history` and `get_scheduled_scans`. Until it
 * does, the mock client serves representative records.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys, useMCP } from "./useMCP";
import type { ScanConfig } from "@/types";

/**
 * Run an area scan. Call as `mutate({ area, config })`. Invalidates search
 * results for the area, all candidate lists, and scan history.
 */
export function useRunScan() {
  const mcp = useMCP();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ area, config }: { area: string; config: ScanConfig }) =>
      mcp.runAreaScan(area, config),
    onSuccess: (_data, { area }) => {
      qc.invalidateQueries({ queryKey: queryKeys.search(area) });
      qc.invalidateQueries({ queryKey: ["candidates"] });
      qc.invalidateQueries({ queryKey: ["scanHistory"] });
      qc.invalidateQueries({ queryKey: queryKeys.scans });
    },
  });
}

/**
 * Scan history. The client returns a flat list; this hook filters by area
 * client-side when an `area` is given (the bridge doesn't take an area arg
 * yet), so the signature matches the dashboard's needs.
 */
export function useScanHistory(area?: string | null) {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.scanHistory(area),
    queryFn: async () => {
      const scans = await mcp.getScanHistory();
      if (!area) return scans;
      const needle = area.toLowerCase();
      return scans.filter((s) => s.area_name.toLowerCase().includes(needle));
    },
  });
}

/** Configured/scheduled scans (daily, weekly, etc.). */
export function useScheduledScans() {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.scheduledScans,
    queryFn: () => mcp.getScheduledScans(),
  });
}
