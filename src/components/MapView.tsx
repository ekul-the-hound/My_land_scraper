/**
 * MapView — Leaflet map of property parcels with:
 *  - custom "stake" markers colored by *discount* (green ≥20% under, yellow
 *    10–20%, red otherwise), with price / acres / price-per-acre tooltips
 *  - clustering via leaflet.markercluster for large counts
 *  - layer filter (all / underpriced / saved / outskirts)
 *  - drawing tools (radius circle, polygon) via leaflet-draw, reporting stats
 *    for the parcels inside the drawn region
 *  - a geocoding search box (Nominatim) with autosuggest from saved areas
 *
 * Uses OpenStreetMap tiles (no API key). Marker clicks call onSelect; the
 * viewport-change and region-stats callbacks let the Map page sync its sidebar.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet-draw";

import type { MapMarker } from "@/types";
import {
  discountBand,
  formatAcres,
  formatCurrency,
  formatPpa,
  scoreToDiscount,
} from "@/utils/formatters";

// Green / yellow / red per the discount thresholds in the spec.
const BAND_COLOR: Record<ReturnType<typeof discountBand>, string> = {
  green: "#3E7C4A",
  yellow: "#D9A441",
  red: "#B84E2A",
};

export type LayerFilter = "all" | "underpriced" | "saved" | "outskirts";

const LAYERS: { id: LayerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "underpriced", label: "Underpriced" },
  { id: "saved", label: "Saved" },
  { id: "outskirts", label: "Outskirts" },
];

/** "Underpriced" for the layer filter: discount at least 10% below average. */
function isUnderpriced(m: MapMarker): boolean {
  return scoreToDiscount(m.underprice_score ?? 0) <= -0.1;
}

function matchesLayer(m: MapMarker, layer: LayerFilter): boolean {
  switch (layer) {
    case "underpriced":
      return isUnderpriced(m);
    case "saved":
      return m.is_saved;
    case "outskirts":
      return m.is_outskirts;
    default:
      return true;
  }
}

function markerColor(m: MapMarker): string {
  return BAND_COLOR[discountBand(scoreToDiscount(m.underprice_score ?? 0))];
}

function stakeIcon(m: MapMarker): L.DivIcon {
  const color = markerColor(m);
  const ring = m.is_saved
    ? "box-shadow:0 0 0 3px #1B3A2F, 0 1px 4px rgba(20,20,15,.4);"
    : "";
  return L.divIcon({
    className: "stake-marker",
    html: `<span class="stake-pin" style="background:${color};${ring}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function tooltipHtml(m: MapMarker): string {
  const scoreLine =
    m.underprice_score != null
      ? `<div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#6E6B5C">score ${Math.round(
          m.underprice_score,
        )}</div>`
      : "";
  return `<div style="min-width:150px">
      <strong style="font-family:Fraunces,serif">${formatCurrency(m.price)}</strong>
      <div style="font-family:'JetBrains Mono',monospace;font-size:11px">
        ${formatAcres(m.acres)} · ${formatPpa(m.price_per_acre)}
      </div>
      ${scoreLine}
    </div>`;
}

/** Stats computed for a drawn region (or any subset of markers). */
export interface RegionStats {
  count: number;
  avg_price_per_acre: number;
  median_price_per_acre: number;
  min_price_per_acre: number;
  max_price_per_acre: number;
}

function regionStats(markers: MapMarker[]): RegionStats {
  const ppas = markers.map((m) => m.price_per_acre).filter((v) => v > 0).sort((a, b) => a - b);
  if (ppas.length === 0) {
    return {
      count: 0,
      avg_price_per_acre: 0,
      median_price_per_acre: 0,
      min_price_per_acre: 0,
      max_price_per_acre: 0,
    };
  }
  const sum = ppas.reduce((a, b) => a + b, 0);
  const mid = Math.floor(ppas.length / 2);
  const median =
    ppas.length % 2 === 0 ? (ppas[mid - 1] + ppas[mid]) / 2 : ppas[mid];
  return {
    count: ppas.length,
    avg_price_per_acre: sum / ppas.length,
    median_price_per_acre: median,
    min_price_per_acre: ppas[0],
    max_price_per_acre: ppas[ppas.length - 1],
  };
}

/** Point-in-polygon (ray casting) over [lat,lng] rings. */
function pointInPolygon(lat: number, lng: number, ring: L.LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i].lat,
      xi = ring[i].lng,
      yj = ring[j].lat,
      xj = ring[j].lng;
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function MapView({
  markers,
  center = [32.35, -95.3], // Tyler, TX
  zoom = 9,
  onSelect,
  className = "",
  savedAreas = [],
  onViewportChange,
  onRegionStats,
}: {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  onSelect?: (propertyId: string) => void;
  className?: string;
  /** Names suggested in the geocode search box (e.g. tracked areas). */
  savedAreas?: string[];
  /** Called with the property_ids currently within the map viewport. */
  onViewportChange?: (visibleIds: string[]) => void;
  /** Called with stats for the drawn region (null when cleared). */
  onRegionStats?: (stats: RegionStats | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const drawnRef = useRef<L.FeatureGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onViewportRef = useRef(onViewportChange);
  onViewportRef.current = onViewportChange;
  const onRegionRef = useRef(onRegionStats);
  onRegionRef.current = onRegionStats;
  // Latest markers, read inside Leaflet event handlers without re-binding.
  const markersRef = useRef(markers);
  markersRef.current = markers;

  const [layer, setLayer] = useState<LayerFilter>("all");
  const [search, setSearch] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const visible = useMemo(
    () => markers.filter((m) => matchesLayer(m, layer)),
    [markers, layer],
  );

  const counts = useMemo(
    () => ({
      all: markers.length,
      underpriced: markers.filter(isUnderpriced).length,
      saved: markers.filter((m) => m.is_saved).length,
      outskirts: markers.filter((m) => m.is_outskirts).length,
    }),
    [markers],
  );

  const markerKey = useMemo(
    () => visible.map((m) => `${m.property_id}:${m.is_saved}`).join(","),
    [visible],
  );

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return savedAreas.filter((a) => a.toLowerCase().includes(q)).slice(0, 6);
  }, [search, savedAreas]);

  // Report which markers are within the current viewport.
  function reportViewport() {
    const map = mapRef.current;
    if (!map || !onViewportRef.current) return;
    const bounds = map.getBounds();
    const ids = markersRef.current
      .filter((m) => bounds.contains([m.lat, m.lon]))
      .map((m) => m.property_id);
    onViewportRef.current(ids);
  }

  // Init map once, with cluster group + draw controls.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
    });
    map.addLayer(cluster);
    clusterRef.current = cluster;

    // Drawing layer + controls (circle + polygon only).
    const drawn = new L.FeatureGroup();
    map.addLayer(drawn);
    drawnRef.current = drawn;

    const drawControl = new L.Control.Draw({
      position: "topleft",
      draw: {
        circle: { shapeOptions: { color: "#D9633B", weight: 2 } },
        polygon: { shapeOptions: { color: "#1B3A2F", weight: 2 } },
        rectangle: false,
        polyline: false,
        marker: false,
        circlemarker: false,
      },
      edit: { featureGroup: drawn, edit: false, remove: true },
    });
    map.addControl(drawControl);

    function computeDrawnStats() {
      const inside: MapMarker[] = [];
      drawn.eachLayer((shape) => {
        if (shape instanceof L.Circle) {
          const c = shape.getLatLng();
          const r = shape.getRadius(); // meters
          for (const m of markersRef.current) {
            if (map.distance(c, [m.lat, m.lon]) <= r) inside.push(m);
          }
        } else if (shape instanceof L.Polygon) {
          const latlngs = shape.getLatLngs()[0] as L.LatLng[];
          for (const m of markersRef.current) {
            if (pointInPolygon(m.lat, m.lon, latlngs)) inside.push(m);
          }
        }
      });
      // De-dup if multiple shapes overlap.
      const uniq = new Map(inside.map((m) => [m.property_id, m]));
      onRegionRef.current?.(uniq.size ? regionStats([...uniq.values()]) : null);
    }

    map.on(L.Draw.Event.CREATED, (e: any) => {
      drawn.clearLayers(); // single active region at a time
      drawn.addLayer(e.layer);
      computeDrawnStats();
    });
    map.on(L.Draw.Event.DELETED, () => {
      onRegionRef.current?.(drawn.getLayers().length ? null : null);
      computeDrawnStats();
    });
    map.on("moveend zoomend", reportViewport);

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      drawnRef.current = null;
    };
    // center/zoom are initial-only by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render markers into the cluster group whenever the visible set changes.
  useEffect(() => {
    const cluster = clusterRef.current;
    const map = mapRef.current;
    if (!cluster || !map) return;
    cluster.clearLayers();

    const latlngs: L.LatLngTuple[] = [];
    for (const m of visible) {
      const pt: L.LatLngTuple = [m.lat, m.lon];
      latlngs.push(pt);
      const mk = L.marker(pt, { icon: stakeIcon(m) });
      mk.bindTooltip(tooltipHtml(m), { direction: "top", offset: [0, -8] });
      mk.on("click", () => onSelectRef.current?.(m.property_id));
      cluster.addLayer(mk);
    }

    if (latlngs.length === 1) {
      map.setView(latlngs[0], 12);
    } else if (latlngs.length > 1) {
      map.fitBounds(L.latLngBounds(latlngs).pad(0.2));
    }
    reportViewport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, visible]);

  // -- geocoding search (Nominatim, no key) -------------------------------
  async function geocodeAndCenter(q: string) {
    const query = q.trim();
    if (!query || !mapRef.current) return;
    setSearching(true);
    setSuggestOpen(false);
    try {
      const url =
        "https://nominatim.openstreetmap.org/search?" +
        new URLSearchParams({ q: query, format: "json", limit: "1" });
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      const data = (await res.json()) as Array<{ lat: string; lon: string }>;
      if (data.length > 0) {
        mapRef.current.setView(
          [parseFloat(data[0].lat), parseFloat(data[0].lon)],
          11,
        );
        reportViewport();
      }
    } catch {
      /* network/geocode failure: leave the map where it is */
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className={`relative ${className}`}>
      {/* Geocoding search */}
      <div className="absolute left-1/2 top-3 z-[1000] w-72 -translate-x-1/2">
        <div className="relative">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSuggestOpen(true);
            }}
            onKeyDown={(e) => e.key === "Enter" && geocodeAndCenter(search)}
            onFocus={() => setSuggestOpen(true)}
            placeholder="Search city or area…"
            className="w-full rounded-sm border border-parchment-line bg-parchment/95 px-3 py-1.5 font-mono text-xs text-ink shadow-plat backdrop-blur placeholder:text-ink-faint focus:border-field"
            aria-label="Search for a place"
          />
          {searching && (
            <span className="absolute right-2 top-1.5 font-mono text-[10px] text-ink-faint">
              …
            </span>
          )}
          {suggestOpen && suggestions.length > 0 && (
            <ul className="absolute mt-1 w-full overflow-hidden rounded-sm border border-parchment-line bg-parchment shadow-plat">
              {suggestions.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    className="block w-full px-3 py-1.5 text-left font-mono text-xs text-ink hover:bg-parchment-dim"
                    onClick={() => {
                      setSearch(s);
                      geocodeAndCenter(s);
                    }}
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Layer controls */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1 rounded-sm border border-parchment-line bg-parchment/95 p-1.5 shadow-plat backdrop-blur">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLayer(l.id)}
            className={`flex items-center justify-between gap-2 rounded-sm px-2.5 py-1 font-mono text-[11px] ${
              layer === l.id
                ? "bg-field text-parchment"
                : "text-ink hover:bg-parchment-dim"
            }`}
            aria-pressed={layer === l.id}
          >
            <span>{l.label}</span>
            <span className="opacity-70">{counts[l.id]}</span>
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="h-full min-h-[420px] w-full"
        aria-label="Property map"
      />
    </div>
  );
}
