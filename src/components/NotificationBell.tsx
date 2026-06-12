/**
 * NotificationBell — header control showing the unread notification count and
 * a dropdown of recent scan notifications. Opening it does not auto-clear;
 * a "Mark all read" action does. Polls via useNotifications (30s interval).
 */
import { useEffect, useRef, useState } from "react";

import {
  useMarkNotificationsRead,
  useNotifications,
  useUnreadCount,
} from "@/hooks/useNotifications";
import { formatDateTime } from "@/utils/formatters";

const KIND_DOT: Record<string, string> = {
  underpriced: "bg-emerald-500",
  outskirts: "bg-sky",
  scan_complete: "bg-ink-faint",
  error: "bg-rose-500",
};

export function NotificationBell() {
  const { data } = useNotifications();
  const unread = useUnreadCount();
  const markRead = useMarkNotificationsRead();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  const items = (data ?? []).slice(0, 12);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-9 w-9 place-items-center rounded-sm text-ink-soft transition hover:bg-parchment-dim"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
      >
        {/* bell */}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M10 19a2 2 0 0 0 4 0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-stake px-1 font-mono text-[10px] font-bold text-parchment">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-sm border border-parchment-line bg-parchment shadow-plat">
          <div className="flex items-center justify-between border-b border-parchment-line px-3 py-2">
            <span className="eyebrow">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                className="font-mono text-[11px] text-stake hover:underline"
                onClick={() => markRead.mutate([])}
              >
                Mark all read
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-ink-faint">
              No notifications yet. Scheduled scans will report here.
            </p>
          ) : (
            <ul className="max-h-96 divide-y divide-parchment-line overflow-y-auto">
              {items.map((n) => (
                <li
                  key={n.id}
                  className={`px-3 py-2.5 ${n.read ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${KIND_DOT[n.kind] ?? "bg-ink-faint"}`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{n.message}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
                        {n.area_name} · {formatDateTime(n.created_at)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
