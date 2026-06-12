/**
 * ScanHistory — chronological record of scans. Rendered as a left-anchored
 * timeline (scans genuinely are a typed sequence in time, so the ordered
 * treatment carries real information).
 */
import type React from "react";

import type { ScanRecord } from "@/types";
import { formatDateTime, formatDuration } from "@/utils/formatters";

export function ScanHistory({
  scans,
  onSelect,
}: {
  scans: ScanRecord[];
  onSelect?: (scanId: string) => void;
}) {
  if (scans.length === 0) {
    return (
      <div className="sheet p-8 text-center">
        <p className="font-display text-xl text-field">No scans recorded</p>
        <p className="mt-1 text-sm text-ink-faint">
          Each scan you run is logged here with its results.
        </p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-parchment-line pl-6">
      {scans.map((s) => {
        const interactive = Boolean(onSelect);
        return (
          <li key={s.scan_id} className="relative">
            <span
              className="absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full
                border-2 border-parchment bg-stake"
              aria-hidden
            />
            <div
              className={`sheet p-4 ${
                interactive
                  ? "cursor-pointer text-left transition hover:border-field hover:shadow-plat"
                  : ""
              }`}
              {...(interactive
                ? {
                    role: "button",
                    tabIndex: 0,
                    onClick: () => onSelect!(s.scan_id),
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect!(s.scan_id);
                      }
                    },
                  }
                : {})}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-lg text-field">{s.area_name}</h3>
                <span className="readout text-xs text-ink-faint">
                  {formatDateTime(s.timestamp)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="pill">{s.properties_found} found</span>
                <span className="pill" data-accent>
                  {s.underpriced_count} underpriced
                </span>
                <span className="pill">{s.outskirts_count} outskirts</span>
                <span className="pill">{formatDuration(s.duration_seconds)}</span>
              </div>
              <p className="readout mt-2 text-[11px] text-ink-faint">{s.scan_id}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
