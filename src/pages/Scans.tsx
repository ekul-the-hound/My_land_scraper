/**
 * Scans — manage automated scans. Lists scheduled scans with their cadence,
 * last/next run, and last result counts; supports add/edit/delete, enable
 * toggle, and run-now. The form (ScanForm) appears inline for create/edit.
 */
import { useState } from "react";

import { ScanForm } from "@/components/ScanForm";
import { QueryState } from "@/components/QueryState";
import {
  useRemoveScheduledScan,
  useRunScheduledScan,
  useScheduledScans,
  useToggleScheduledScan,
  useUpsertScheduledScan,
} from "@/hooks/useScheduledScans";
import type { ScheduledScan } from "@/types";
import { formatDateTime } from "@/utils/formatters";

type FormMode = { kind: "closed" } | { kind: "create" } | { kind: "edit"; scan: ScheduledScan };

export function Scans() {
  const scans = useScheduledScans();
  const upsert = useUpsertScheduledScan();
  const toggle = useToggleScheduledScan();
  const remove = useRemoveScheduledScan();
  const run = useRunScheduledScan();

  const [mode, setMode] = useState<FormMode>({ kind: "closed" });
  const [runningId, setRunningId] = useState<string | null>(null);

  const list = scans.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-field">Automated scans</h2>
          <p className="mt-1 text-sm text-ink-faint">
            Scheduled scans run on the backend and notify you when new
            underpriced or outskirts parcels appear.
          </p>
        </div>
        {mode.kind === "closed" && (
          <button
            type="button"
            className="btn-stake"
            onClick={() => setMode({ kind: "create" })}
          >
            Add scan
          </button>
        )}
      </div>

      {mode.kind !== "closed" && (
        <ScanForm
          scan={mode.kind === "edit" ? mode.scan : undefined}
          busy={upsert.isPending}
          onCancel={() => setMode({ kind: "closed" })}
          onSubmit={(input) =>
            upsert.mutate(input, { onSuccess: () => setMode({ kind: "closed" }) })
          }
        />
      )}

      <QueryState
        isLoading={scans.isLoading}
        isError={scans.isError}
        error={scans.error}
      >
        {list.length === 0 ? (
          <div className="sheet p-8 text-center">
            <p className="font-display text-xl text-field">No scheduled scans</p>
            <p className="mt-1 text-sm text-ink-faint">
              Add a scan to have the backend watch an area automatically.
            </p>
          </div>
        ) : (
          <div className="sheet overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-parchment-line text-left font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                    <th className="px-4 py-3">Scan</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Last run</th>
                    <th className="px-4 py-3">Next run</th>
                    <th className="px-4 py-3 text-right">Found</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr
                      key={s.scan_id}
                      className="border-b border-parchment-line/60 last:border-0"
                    >
                      <td className="px-4 py-3">
                        <div className="font-display text-field">{s.area_name}</div>
                        <div className="font-mono text-[11px] text-ink-faint">
                          {s.config.area} · {s.config.area_type}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            toggle.mutate({
                              scan_id: s.scan_id,
                              schedule: s.schedule as never,
                              enabled: !s.enabled,
                              config: s.config,
                            })
                          }
                          className={`pill ${s.enabled ? "" : "opacity-50"}`}
                          title={s.enabled ? "Enabled — click to pause" : "Paused — click to enable"}
                        >
                          {s.schedule} {s.enabled ? "· on" : "· off"}
                        </button>
                      </td>
                      <td className="readout px-4 py-3 text-xs text-ink-faint">
                        {s.last_run ? formatDateTime(s.last_run) : "never"}
                      </td>
                      <td className="readout px-4 py-3 text-xs text-ink-faint">
                        {s.enabled && s.next_run ? formatDateTime(s.next_run) : "—"}
                      </td>
                      <td className="readout px-4 py-3 text-right">
                        {s.last_properties_found ?? "—"}
                        {s.last_underpriced_count != null &&
                          s.last_underpriced_count > 0 && (
                            <span className="ml-1 text-stake">
                              ({s.last_underpriced_count}↓)
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn-quiet px-2.5 py-1 text-xs"
                            disabled={run.isPending && runningId === s.scan_id}
                            onClick={() => {
                              setRunningId(s.scan_id);
                              run.mutate(s.scan_id, {
                                onSettled: () => setRunningId(null),
                              });
                            }}
                          >
                            {run.isPending && runningId === s.scan_id
                              ? "Running…"
                              : "Run now"}
                          </button>
                          <button
                            type="button"
                            className="btn-quiet px-2.5 py-1 text-xs"
                            onClick={() => setMode({ kind: "edit", scan: s })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="rounded-sm border border-rose-300 px-2.5 py-1 font-mono text-xs text-rose-700 transition hover:bg-rose-50"
                            onClick={() => {
                              if (
                                window.confirm(`Delete scheduled scan "${s.area_name}"?`)
                              ) {
                                remove.mutate(s.scan_id);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
