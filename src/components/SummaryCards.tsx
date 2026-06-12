/**
 * SummaryCards — top-line metric tiles for the Overview. Each tile is a small
 * plat readout: a label, a big mono number, and an optional sub-note. When a
 * tile has a `to`, it renders as a router link and navigates on click.
 */
import { Link } from "react-router-dom";

export interface SummaryMetric {
  label: string;
  value: string;
  note?: string;
  accent?: boolean;
  /** Route to navigate to when the card is clicked (e.g. "/saved"). */
  to?: string;
}

export function SummaryCards({ metrics }: { metrics: SummaryMetric[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => {
        const body = (
          <>
            <p className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              {m.label}
            </p>
            <p
              className={`readout mt-2 text-3xl font-bold ${m.accent ? "text-stake" : "text-field"}`}
            >
              {m.value}
            </p>
            {m.note && (
              <p className="mt-1 font-mono text-[11px] text-ink-faint">{m.note}</p>
            )}
          </>
        );

        return m.to ? (
          <Link
            key={m.label}
            to={m.to}
            className="sheet group p-4 transition hover:border-field hover:shadow-plat"
          >
            {body}
            <span className="mt-2 inline-block font-mono text-[10px] text-stake opacity-0 transition group-hover:opacity-100">
              View →
            </span>
          </Link>
        ) : (
          <div key={m.label} className="sheet p-4">
            {body}
          </div>
        );
      })}
    </div>
  );
}
