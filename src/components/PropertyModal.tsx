/**
 * PropertyModal — full detail overlay for one property. Fetches PropertyDetails
 * live (the backend stores summary rows and pulls detail fields on demand).
 * Closes on backdrop click or Escape.
 */
import { useEffect, useRef, useState } from "react";
import L from "leaflet";

import { usePropertyDetails } from "@/hooks/useProperties";
import {
  formatAcres,
  formatCoords,
  formatCurrency,
  formatPpa,
  formatPropertyType,
} from "@/utils/formatters";

export function PropertyModal({
  propertyId,
  saved = false,
  onSave,
  onClose,
}: {
  propertyId: string;
  saved?: boolean;
  onSave?: (id: string) => void;
  onClose: () => void;
}) {
  const { data, isLoading, isError, error } = usePropertyDetails(propertyId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const p = data?.property;
  const images = p?.images ?? [];
  const [active, setActive] = useState(0);

  // Mini location map. Initializes once the property (and its coords) arrive.
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  useEffect(() => {
    if (!p || !mapElRef.current || mapRef.current) return;
    if (p.lat === 0 && p.lon === 0) return; // no geocode -> skip map
    const map = L.map(mapElRef.current, {
      center: [p.lat, p.lon],
      zoom: 12,
      scrollWheelZoom: false,
      attributionControl: false,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);
    L.marker([p.lat, p.lon]).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [p]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Property details"
    >
      <div
        className="sheet flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-parchment-line px-6 py-4">
          <div className="min-w-0">
            <p className="eyebrow">
              {p ? formatPropertyType(p.property_type) : "Parcel"}
            </p>
            <h2 className="mt-1 font-display text-2xl text-field">
              {p?.address || "Property details"}
            </h2>
            {p && (
              <p className="readout mt-1 text-xs text-ink-faint">
                {p.city}, {p.state} {p.zip_code} · {formatCoords(p.lat, p.lon)}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn-quiet px-3 py-1"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </header>

        <div className="overflow-y-auto px-6 py-5">
          {isLoading && (
            <p className="readout text-sm text-ink-faint">Loading parcel record…</p>
          )}
          {isError && (
            <div className="sheet border-stake/40 p-4">
              <p className="font-mono text-sm text-stake-deep">
                Couldn't load this parcel. {(error as Error)?.message}
              </p>
            </div>
          )}

          {p && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-parchment-line bg-parchment-line">
                <Cell label="Price" value={formatCurrency(p.price)} />
                <Cell label="Acreage" value={formatAcres(p.acres)} />
                <Cell label="Per acre" value={formatPpa(p.price_per_acre)} accent />
              </div>

              {images.length > 0 && (
                <section>
                  <p className="eyebrow mb-2">Photos</p>
                  <div className="overflow-hidden rounded-sm border border-parchment-line bg-parchment-dim">
                    <img
                      src={images[active]}
                      alt={`${p.address || "Property"} — photo ${active + 1}`}
                      className="aspect-[16/10] w-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.opacity = "0.3";
                      }}
                    />
                  </div>
                  {images.length > 1 && (
                    <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                      {images.map((src, i) => (
                        <button
                          key={src + i}
                          type="button"
                          onClick={() => setActive(i)}
                          className={`h-14 w-20 flex-shrink-0 overflow-hidden rounded-sm border ${
                            i === active
                              ? "border-stake ring-1 ring-stake"
                              : "border-parchment-line opacity-70"
                          }`}
                          aria-label={`View photo ${i + 1}`}
                        >
                          <img src={src} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {p.lat !== 0 || p.lon !== 0 ? (
                <section>
                  <p className="eyebrow mb-2">Location</p>
                  <div
                    ref={mapElRef}
                    className="h-48 w-full overflow-hidden rounded-sm border border-parchment-line"
                    aria-label="Property location map"
                  />
                </section>
              ) : null}

              {p.description && (
                <section>
                  <p className="eyebrow mb-2">Description</p>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {p.description}
                  </p>
                </section>
              )}

              <section className="grid gap-4 sm:grid-cols-2">
                <Field label="Broker" value={p.broker_name || "—"} />
                <Field label="Phone" value={p.broker_phone || "—"} mono />
                <Field label="Zoning" value={p.zoning ?? "—"} />
                <Field label="Utilities" value={p.utilities ?? "—"} />
                <Field label="School district" value={p.school_district ?? "—"} />
                <Field label="Flood zone" value={p.flood_zone ?? "—"} />
                {p.lot_shape && <Field label="Lot shape" value={p.lot_shape} />}
                {p.area_name && <Field label="Area" value={p.area_name} />}
              </section>

              {p.amenities.length > 0 && (
                <section>
                  <p className="eyebrow mb-2">Amenities</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.amenities.map((a) => (
                      <span key={a} className="pill">
                        {a}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {p.easements && p.easements.length > 0 && (
                <section>
                  <p className="eyebrow mb-2">Easements</p>
                  <ul className="space-y-1">
                    {p.easements.map((e) => (
                      <li key={e} className="text-sm text-ink-soft">
                        — {e}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>

        {p && (
          <footer className="flex gap-2 border-t border-parchment-line p-4">
            <a
              className="btn-quiet flex-1"
              href={p.listing_url}
              target="_blank"
              rel="noreferrer"
            >
              Open listing
            </a>
            <button
              type="button"
              className={saved ? "btn-quiet flex-1" : "btn-stake flex-1"}
              onClick={() => onSave?.(p.property_id)}
              aria-pressed={saved}
            >
              {saved ? "Saved" : "Save parcel"}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}

function Cell({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-parchment px-4 py-3">
      <div className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div
        className={`readout mt-0.5 text-base font-medium ${accent ? "text-stake" : "text-ink"}`}
      >
        {value}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className={`mt-0.5 text-sm text-ink ${mono ? "readout" : ""}`}>
        {value}
      </div>
    </div>
  );
}
