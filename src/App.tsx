/**
 * App shell: a plat-sheet header with the survey wordmark and tab navigation,
 * wrapping the routed pages.
 */
import { NavLink, Route, Routes } from "react-router-dom";

import { AreaStats } from "@/pages/AreaStats";
import { Candidates } from "@/pages/Candidates";
import { Map } from "@/pages/Map";
import { Overview } from "@/pages/Overview";
import { Properties } from "@/pages/Properties";
import { Saved } from "@/pages/Saved";

const NAV = [
  { to: "/", label: "Overview", end: true },
  { to: "/properties", label: "Properties" },
  { to: "/candidates", label: "Candidates" },
  { to: "/map", label: "Map" },
  { to: "/area-stats", label: "Area stats" },
  { to: "/saved", label: "Saved" },
];

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-parchment-line bg-parchment/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            {/* Survey stake mark */}
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
              <line x1="6" y1="3" x2="6" y2="19" stroke="#3A3A30" strokeWidth="2" strokeLinecap="round" />
              <path d="M6 3 L17 6 L6 9 Z" fill="#D9633B" />
            </svg>
            <div>
              <p className="font-display text-lg leading-none text-field">
                Land Scanner
              </p>
              <p className="font-mono text-[10px] uppercase tracking-eyebrow text-ink-faint">
                East Texas plat
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  [
                    "rounded-sm px-3 py-1.5 font-mono text-xs uppercase tracking-wide transition-colors",
                    isActive
                      ? "bg-field text-parchment"
                      : "text-ink-soft hover:bg-parchment-dim",
                  ].join(" ")
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/candidates" element={<Candidates />} />
          <Route path="/map" element={<Map />} />
          <Route path="/area-stats" element={<AreaStats />} />
          <Route path="/saved" element={<Saved />} />
        </Routes>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
        <p className="border-t border-parchment-line pt-4 font-mono text-[11px] text-ink-faint">
          Data via the Land.com MCP server · scores relative to area comps, not
          investment advice.
        </p>
      </footer>
    </div>
  );
}
