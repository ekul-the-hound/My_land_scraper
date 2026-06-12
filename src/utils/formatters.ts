/**
 * Display formatters. These intentionally mirror the backend's
 * utils/helpers.py (format_currency, format_acres) so the UI reads the same
 * way the server logs and stores values.
 */

/** $123,456 — no decimals, like format_currency. */
export function formatCurrency(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

/** "12.5 acres" / "1 acre" / "12 acres" — trims trailing zeros. */
export function formatAcres(acres: number): string {
  const text = parseFloat(acres.toFixed(2)).toString();
  const unit = acres === 1 ? "acre" : "acres";
  return `${text} ${unit}`;
}

/** "$5,000/ac" compact price-per-acre. */
export function formatPpa(ppa: number): string {
  return `${formatCurrency(ppa)}/ac`;
}

/** "32.3500, -95.3000" survey-style coordinate pair. */
export function formatCoords(lat: number, lon: number): string {
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

/** Discount fraction (-0.25) -> "25% below" / "5% above" / "at average". */
export function formatDiscount(fraction: number): string {
  const pct = Math.round(Math.abs(fraction) * 100);
  if (pct === 0) return "at average";
  return fraction < 0 ? `${pct}% below avg` : `${pct}% above avg`;
}

/** ISO string -> "Jun 9, 2026". */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** ISO string -> "Jun 9, 2026, 2:30 PM". */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Seconds -> "3.2s" / "1m 04s". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

/** Drive minutes -> "~25 min" / "—" for null. */
export function formatDriveTime(min: number | null | undefined): string {
  if (min == null) return "—";
  return `~${Math.round(min)} min`;
}

/** Score 0-100 -> band label used for the parcel-stake gauge. */
export function scoreBand(score: number): "hot" | "good" | "fair" | "low" {
  if (score >= 75) return "hot";
  if (score >= 50) return "good";
  if (score >= 25) return "fair";
  return "low";
}

/**
 * Estimated discount fraction implied by an underprice score, inverting the
 * analyzer's scoring (score 100 => −0.50, score 0 => +0.10). Negative means
 * below the area average. Used where only a score is available (map markers).
 */
export function scoreToDiscount(score: number): number {
  // score = (0.10 - discount) / 0.60 * 100  =>  discount = 0.10 - score/100*0.60
  return 0.1 - (score / 100) * 0.6;
}

/**
 * Green/yellow/red band by discount, per the map spec:
 *   green  : >= 20% underpriced (discount <= -0.20)
 *   yellow : 10-20% underpriced (-0.20 < discount <= -0.10)
 *   red    : not meaningfully underpriced (discount > -0.10)
 */
export function discountBand(discount: number): "green" | "yellow" | "red" {
  if (discount <= -0.2) return "green";
  if (discount <= -0.1) return "yellow";
  return "red";
}

/** Title-case a snake_case property_type for display. */
export function formatPropertyType(type: string): string {
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
