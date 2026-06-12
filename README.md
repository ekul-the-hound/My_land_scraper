# Land Scanner — Dashboard

A React + TypeScript dashboard for the **Land.com MCP server**. It searches
areas for land listings, scores them for how far below market they sit, maps
parcels, flags larger parcels on a city's outskirts, tracks saved properties,
and runs automated scans that notify you when new underpriced parcels appear.

The UI is built around a "plat survey" visual theme (field green + parchment +
a surveyor-orange accent) rather than a generic dashboard look.

---

## Overview

```
land-scanner-app/
├── src/
│   ├── components/   # PropertyCard, PropertyModal, MapView, FilterPanel,
│   │                 # SummaryCards, SavedList, CandidatesList, AreaStatsPanel,
│   │                 # ScanHistory, ScanForm, NotificationBell, …
│   ├── pages/        # Overview, Properties, Saved, Candidates, AreaStats,
│   │                 # Map, Scans
│   ├── hooks/        # useMCP, useProperties, useSaved, useScans,
│   │                 # useScheduledScans, useNotifications
│   ├── services/     # mcp_client.ts (typed client) + mock.ts (offline data)
│   ├── types/        # Zod schemas mirroring the backend Pydantic models
│   ├── utils/        # formatters
│   ├── App.tsx       # router + shell
│   ├── main.tsx      # providers (React Query, MCP context, Router)
│   └── index.css     # Tailwind + theme
├── scripts/start.sh  # install + run dev
├── .env.example
└── vite.config.ts
```

The dashboard talks to the MCP server through a typed client
(`src/services/mcp_client.ts`). Every response is validated with Zod against
schemas that mirror the backend's Pydantic models, so malformed payloads fail
at the boundary instead of leaking into the UI.

**Mock fallback:** if the backend bridge is unreachable, the client serves
bundled mock data (`src/services/mock.ts`) so the UI stays usable for
development. Set `VITE_USE_MOCK=true` to force this.

---

## Requirements

- Node.js 18+ and npm
- (For live data) the Land.com MCP server, exposed over HTTP via a bridge —
  see **Connecting to the MCP server** below.

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# edit .env if your bridge runs somewhere other than the default

# 3. Run the dev server
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173).

Or use the helper script:

```bash
./scripts/start.sh
```

---

## Environment variables

Vite only exposes variables prefixed with `VITE_` to client code, so the
MCP endpoint variable is named `VITE_MCP_BASE`. (This is the app's equivalent
of the `MCP_SERVER_URL` setting referenced in the project brief.)

| Variable         | Default | Description |
|------------------|---------|-------------|
| `VITE_MCP_BASE`  | `/api`  | Base URL of the HTTP bridge that forwards tool calls to the MCP server. In dev, `/api` is proxied to `http://localhost:8000` (see `vite.config.ts`). Set to an absolute URL (e.g. `http://localhost:8000`) to talk to a bridge directly. |
| `VITE_USE_MOCK`  | `false` | When `true`, bypasses the network entirely and runs on bundled mock data. Useful for UI work with no backend running. |

---

## Scripts

| Command           | What it does |
|-------------------|--------------|
| `npm run dev`     | Start the Vite dev server with HMR |
| `npm run build`   | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint`    | Type-check only (`tsc --noEmit`) |

---

## Features

- **Overview** — summary cards (total properties, underpriced deals, saved,
  areas tracked), an all-parcels map, a top-10 recent-properties list, and
  recent scans.
- **Properties** — filterable, sortable (score / price / acreage), paginated
  grid of property cards with save + detail modal and a "View on Map" link.
- **Candidates** — listings scored for underpricing, filter-by-area, per-card
  save/dismiss, and an optional "Save all".
- **Saved** — saved parcels with notes, sort options, and remove.
- **Area Stats** — per-area price-per-acre statistics (avg/median/min/max),
  add-area control, and a compare table across areas.
- **Map** — Leaflet map with:
  - markers colored by discount (green ≥20% under, yellow 10–20%, red otherwise),
    with price/acres/price-per-acre tooltips and click-to-open details;
  - layer controls (all / underpriced / saved / outskirts);
  - drawing tools (radius circle + polygon) reporting stats for the drawn region;
  - marker clustering for large counts;
  - place search (OpenStreetMap Nominatim) with autosuggest from tracked areas;
  - a sidebar list synced to the map viewport, with filters and quick-save.
- **Scans** — create/edit/delete scheduled scans (Zod-validated form), run on
  demand, enable/pause, and see last/next run + last result counts.
- **Notifications** — in-app bell with unread badge, fed by the scheduler when
  new underpriced/outskirts parcels appear.

---

## Connecting to the MCP server

The Land.com MCP server speaks the MCP protocol over **stdio**, which a browser
cannot open directly. To use live data, run a small HTTP bridge that accepts

```
POST {VITE_MCP_BASE}/tools/call
body: { "tool": "<tool_name>", "args": { ... } }
```

and forwards each call to the MCP server, returning the tool's output model as
JSON. Point `VITE_MCP_BASE` at that bridge (the dev proxy already targets
`http://localhost:8000`). Until the bridge is running, the app uses mock data.

The client wraps all MCP tools: `search_area`, `get_area_stats`,
`find_underpriced`, `filter_outskirts`, `get_property_details`,
`run_area_scan`, `save_property`, `get_saved_properties`, `get_candidates`,
`get_map_markers`, plus the scheduled-scan and notification tools.

---

## Notes

- The production bundle is large (~600 kB) because it includes Leaflet plus the
  draw and markercluster plugins. To trim it, code-split the Map route with a
  dynamic `import()` or configure `build.rollupOptions.output.manualChunks`.
- Some UI affordances (scheduled scans, notifications, dismiss) rely on backend
  tools that the scheduler service provides; see the backend's
  `SCHEDULER_INTEGRATION.md`.
