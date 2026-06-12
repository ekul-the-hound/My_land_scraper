/**
 * Deterministic mock backend.
 *
 * Mirrors the seed data in the Python test suite (tests/conftest.py: Smith
 * County p1..p5 plus a Dallas-area p6) so the dashboard behaves the same way
 * the server tests assert, even with no bridge running. Saved state is kept in
 * a module-level map for the session.
 */
import type {
  AreaStats,
  FindUnderpricedOutput,
  FilterOutskirtsOutput,
  GetAreaStatsOutput,
  GetCandidatesOutput,
  GetMapMarkersOutput,
  GetPropertyDetailsOutput,
  GetSavedPropertiesOutput,
  Notification,
  Property,
  RunAreaScanOutput,
  SavePropertyOutput,
  ScanConfig,
  ScanRecord,
  ScheduledScan,
  ScheduledScanInput,
  SearchAreaOutput,
  SearchQuery,
  UnderpricedProperty,
} from "@/types";

const NOW = new Date().toISOString();

function prop(
  pid: string,
  ppa: number,
  acres = 10,
  area = "Smith County",
  city = "Tyler",
  ptype = "residential_land",
  lat = 32.4,
  lon = -95.35,
): Property {
  return {
    property_id: pid,
    price: ppa * acres,
    acres,
    price_per_acre: ppa,
    lat,
    lon,
    address: `${100 + parseInt(pid.replace(/\D/g, "") || "0", 10)} County Rd`,
    city,
    state: "TX",
    zip_code: "75701",
    listing_url: `https://www.land.com/property/${pid}/`,
    broker_name: "Jane Broker",
    broker_phone: "555-0100",
    amenities: ["pond", "road frontage"],
    images: [],
    boundary_polygon: null,
    utilities: "electric at road",
    zoning: "agricultural",
    year_built: null,
    lot_shape: "rectangular",
    property_type: ptype,
    found_date: NOW,
    area_name: area,
  };
}

const SEED: Property[] = [
  prop("p1", 5000, 10, "Smith County", "Tyler", "residential_land", 32.41, -95.34),
  prop("p2", 6000, 12, "Smith County", "Tyler", "residential_land", 32.38, -95.38),
  prop("p3", 7000, 8, "Smith County", "Tyler", "residential_land", 32.43, -95.31),
  prop("p4", 2000, 15, "Smith County", "Tyler", "residential_land", 32.36, -95.4),
  prop("p5", 4000, 40, "Smith County", "Tyler", "farm", 32.45, -95.28),
  prop("p6", 9000, 6, "Dallas County", "Dallas", "residential_land", 32.78, -96.8),
];

const saved = new Map<string, { notes: string; date: string }>();

function matchArea(p: Property, area: string): boolean {
  const a = area.toLowerCase();
  return (
    (p.area_name ?? "").toLowerCase().includes(a) ||
    p.city.toLowerCase().includes(a)
  );
}

function statsFor(area: string, propertyType: string): AreaStats {
  const rows = SEED.filter(
    (p) => matchArea(p, area) && p.property_type === propertyType,
  );
  const ppas = rows.map((r) => r.price_per_acre).filter((v) => v > 0);
  if (ppas.length === 0) {
    return {
      area_name: area,
      avg_price_per_acre: 0,
      median_price_per_acre: 0,
      min_price_per_acre: 0,
      max_price_per_acre: 0,
      total_listings: rows.length,
      std_dev_price_per_acre: 0,
      date_computed: NOW,
      sample_size: 0,
    };
  }
  const sorted = [...ppas].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const avg = ppas.reduce((s, v) => s + v, 0) / ppas.length;
  const variance =
    ppas.reduce((s, v) => s + (v - avg) ** 2, 0) / ppas.length;
  return {
    area_name: area,
    avg_price_per_acre: avg,
    median_price_per_acre: median,
    min_price_per_acre: Math.min(...ppas),
    max_price_per_acre: Math.max(...ppas),
    total_listings: rows.length,
    std_dev_price_per_acre: Math.sqrt(variance),
    date_computed: NOW,
    sample_size: ppas.length,
  };
}

const DISCOUNT_CEIL = 0.1;
const SCORE_SPAN = 0.6; // ceil - floor (0.10 - (-0.50))

function score(p: Property, avg: number): UnderpricedProperty {
  const discount = avg > 0 ? (p.price_per_acre - avg) / avg : 0;
  const raw = ((DISCOUNT_CEIL - discount) / SCORE_SPAN) * 100;
  const s = Math.max(0, Math.min(100, raw));
  return {
    ...p,
    underprice_score: Math.round(s * 100) / 100,
    discount_percentage: Math.round(discount * 10000) / 10000,
    area_avg_price_per_acre: avg,
    is_outskirts: matchArea(p, "Tyler") && p.property_type !== "farm",
    drive_time_to_city_min: p.city === "Dallas" ? 95 : 18,
  };
}

// --- tool mocks -----------------------------------------------------------

export function searchArea(query: SearchQuery): SearchAreaOutput {
  const props = SEED.filter((p) => matchArea(p, query.area));
  return { properties: props, total_count: props.length };
}

export function getAreaStats(
  area: string,
  propertyType: string,
): GetAreaStatsOutput {
  return { stats: statsFor(area, propertyType) };
}

export function findUnderpriced(
  area: string,
  minAcres: number,
  maxAcres: number,
  discountThreshold: number,
): FindUnderpricedOutput {
  const stats = statsFor(area, "residential_land");
  const inRange = SEED.filter(
    (p) =>
      matchArea(p, area) &&
      p.property_type === "residential_land" &&
      p.acres >= minAcres &&
      p.acres <= maxAcres,
  );
  const scored = inRange
    .map((p) => score(p, stats.avg_price_per_acre))
    .filter((p) => p.discount_percentage <= -Math.abs(discountThreshold))
    .sort((a, b) => b.underprice_score - a.underprice_score);
  return { properties: scored, area_stats: stats };
}

export function filterOutskirts(
  city: string,
  _maxDriveTimeMin: number,
  minAcres: number,
): FilterOutskirtsOutput {
  const props = SEED.filter(
    (p) => matchArea(p, city) && p.acres >= minAcres && p.city !== "Dallas",
  );
  return { properties: props };
}

export function getPropertyDetails(
  propertyId: string,
): GetPropertyDetailsOutput {
  const base = SEED.find((p) => p.property_id === propertyId) ?? SEED[0];
  return {
    property: {
      ...base,
      description:
        "Gently rolling acreage with road frontage and a stock pond. " +
        "Cleared building site near the front; mixed hardwoods toward the rear.",
      tax_history: [{ year: 2025, amount: 412 }],
      price_history: [{ date: "2026-01-10", price: base.price }],
      school_district: "Tyler ISD",
      flood_zone: "Zone X (minimal)",
      easements: ["utility easement along north line"],
    },
  };
}

export function runAreaScan(area: string, config: ScanConfig): RunAreaScanOutput {
  const props = SEED.filter((p) => matchArea(p, area));
  const stats = statsFor(area, "residential_land");
  const under = props
    .filter((p) => p.property_type === "residential_land")
    .map((p) => score(p, stats.avg_price_per_acre))
    .filter((p) => p.discount_percentage <= -config.discount_threshold);
  return {
    result: {
      scan_id: `scan-${Math.floor(Date.now() / 1000)}-${area
        .toLowerCase()
        .replace(/\s+/g, "-")}`,
      area_name: config.area_name,
      properties_found: props.length,
      underpriced_count: under.length,
      outskirts_count: props.filter((p) => p.city !== "Dallas").length,
      timestamp: NOW,
      duration_seconds: 2.4,
      config,
      properties: props,
    },
  };
}

export function saveProperty(
  propertyId: string,
  notes: string,
): SavePropertyOutput {
  saved.set(propertyId, { notes, date: new Date().toISOString() });
  return { success: true, saved_count: saved.size };
}

export function getSavedProperties(): GetSavedPropertiesOutput {
  const out = [...saved.entries()].flatMap(([pid, meta]) => {
    const p = SEED.find((x) => x.property_id === pid);
    return p
      ? [{ property_id: pid, saved_date: meta.date, notes: meta.notes, property: p }]
      : [];
  });
  return { properties: out };
}

export function getCandidates(area?: string): GetCandidatesOutput {
  const stats = statsFor(area ?? "Smith County", "residential_land");
  const scored = SEED.filter((p) => (area ? matchArea(p, area) : true))
    .filter((p) => !saved.has(p.property_id))
    .map((p) => {
      const s = statsFor(p.area_name ?? p.city, p.property_type);
      return score(p, s.avg_price_per_acre || stats.avg_price_per_acre);
    })
    .sort((a, b) => b.underprice_score - a.underprice_score);
  return { properties: scored };
}

export function getMapMarkers(propertyIds: string[]): GetMapMarkersOutput {
  const markers = propertyIds.flatMap((pid) => {
    const p = SEED.find((x) => x.property_id === pid);
    if (!p) return [];
    const s = statsFor(p.area_name ?? p.city, p.property_type);
    const scored = score(p, s.avg_price_per_acre);
    return [
      {
        property_id: p.property_id,
        lat: p.lat,
        lon: p.lon,
        price: p.price,
        acres: p.acres,
        price_per_acre: p.price_per_acre,
        label: `$${Math.round(p.price).toLocaleString()} | ${p.acres} ac`,
        underprice_score: scored.underprice_score,
        is_saved: saved.has(p.property_id),
        is_outskirts: false,
      },
    ];
  });
  return { markers };
}

export function removeSaved(propertyId: string): SavePropertyOutput {
  const existed = saved.delete(propertyId);
  return { success: existed, saved_count: saved.size };
}

// --- scheduled scans (stateful mock) --------------------------------------
function mkConfig(area: string, schedule: string): ScanConfig {
  return {
    area_name: area,
    area,
    area_type: "county",
    min_acres: 5,
    max_acres: 50,
    max_price: 250_000,
    discount_threshold: 0.2,
    max_drive_time_min: 30,
    schedule,
  };
}

function nextRunFor(schedule: string): string {
  const ms =
    schedule === "6h"
      ? 6 * 3_600_000
      : schedule === "12h"
        ? 12 * 3_600_000
        : schedule === "weekly"
          ? 7 * 86_400_000
          : 86_400_000;
  return new Date(Date.now() + ms).toISOString();
}

const scheduled = new Map<string, ScheduledScan>([
  [
    "sched-smith-daily",
    {
      scan_id: "sched-smith-daily",
      area_name: "Smith County",
      schedule: "daily",
      enabled: true,
      config: mkConfig("Smith County", "daily"),
      last_run: new Date(Date.now() - 86_400_000).toISOString(),
      next_run: nextRunFor("daily"),
      last_properties_found: 6,
      last_underpriced_count: 1,
      last_outskirts_count: 5,
    },
  ],
  [
    "sched-tyler-weekly",
    {
      scan_id: "sched-tyler-weekly",
      area_name: "Tyler",
      schedule: "weekly",
      enabled: false,
      config: mkConfig("Tyler", "weekly"),
      last_run: null,
      next_run: nextRunFor("weekly"),
      last_properties_found: null,
      last_underpriced_count: null,
      last_outskirts_count: null,
    },
  ],
]);

let scheduledSeq = 0;
const notifications: Notification[] = [
  {
    id: "ntf-seed-1",
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
    scan_id: "sched-smith-daily",
    area_name: "Smith County",
    kind: "underpriced",
    message: "1 new underpriced parcel in Smith County (score 88).",
    property_ids: ["p4"],
    read: false,
  },
];

export function getScheduledScans(): ScheduledScan[] {
  return [...scheduled.values()];
}

export function upsertScheduledScan(input: ScheduledScanInput): ScheduledScan {
  const id = input.scan_id ?? `sched-${Date.now()}-${scheduledSeq++}`;
  const existing = scheduled.get(id);
  const record: ScheduledScan = {
    scan_id: id,
    area_name: input.config.area_name || input.config.area,
    schedule: input.schedule,
    enabled: input.enabled,
    config: input.config,
    last_run: existing?.last_run ?? null,
    next_run: input.enabled ? nextRunFor(input.schedule) : null,
    last_properties_found: existing?.last_properties_found ?? null,
    last_underpriced_count: existing?.last_underpriced_count ?? null,
    last_outskirts_count: existing?.last_outskirts_count ?? null,
  };
  scheduled.set(id, record);
  return record;
}

export function removeScheduledScan(scanId: string): { success: boolean } {
  return { success: scheduled.delete(scanId) };
}

export function runScheduledScan(scanId: string): ScheduledScan {
  const s = scheduled.get(scanId);
  if (!s) throw new Error(`No scheduled scan ${scanId}`);
  const result = runAreaScan(s.config.area, s.config).result;
  const updated: ScheduledScan = {
    ...s,
    last_run: new Date().toISOString(),
    next_run: s.enabled ? nextRunFor(s.schedule) : null,
    last_properties_found: result.properties_found,
    last_underpriced_count: result.underpriced_count,
    last_outskirts_count: result.outskirts_count,
  };
  scheduled.set(scanId, updated);
  if (result.underpriced_count > 0) {
    notifications.unshift({
      id: `ntf-${Date.now()}`,
      created_at: new Date().toISOString(),
      scan_id: scanId,
      area_name: s.area_name,
      kind: "underpriced",
      message: `${result.underpriced_count} underpriced parcel(s) found in ${s.area_name}.`,
      property_ids: result.properties.slice(0, 5).map((p) => p.property_id),
      read: false,
    });
  }
  return updated;
}

export function getNotifications(): Notification[] {
  return [...notifications];
}

export function markNotificationsRead(ids: string[]): { updated: number } {
  let n = 0;
  const target = new Set(ids);
  for (const note of notifications) {
    if ((ids.length === 0 || target.has(note.id)) && !note.read) {
      note.read = true;
      n++;
    }
  }
  return { updated: n };
}

export function getScanHistory(): ScanRecord[] {
  return [
    {
      scan_id: "scan-1749470400-smith-county",
      area_name: "Smith County",
      properties_found: 6,
      underpriced_count: 1,
      outskirts_count: 5,
      timestamp: new Date(Date.now() - 86_400_000).toISOString(),
      duration_seconds: 2.4,
    },
    {
      scan_id: "scan-1749384000-tyler",
      area_name: "Tyler",
      properties_found: 5,
      underpriced_count: 1,
      outskirts_count: 5,
      timestamp: new Date(Date.now() - 172_800_000).toISOString(),
      duration_seconds: 3.1,
    },
  ];
}

/** Exposed so the Map page can render every seeded property without a search. */
export const ALL_PROPERTY_IDS = SEED.map((p) => p.property_id);
