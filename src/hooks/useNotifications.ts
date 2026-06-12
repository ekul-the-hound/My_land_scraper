/**
 * In-app notification hooks. The scheduler service emits notifications when a
 * scan finds new underpriced/outskirts parcels; the UI polls for them and
 * shows an unread badge in the header.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys, useMCP } from "./useMCP";

/** Fetch notifications, polling every 30s so scheduler output surfaces live. */
export function useNotifications() {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => mcp.getNotifications(),
    refetchInterval: 30_000,
  });
}

/** Count of unread notifications (0 while loading). */
export function useUnreadCount(): number {
  const { data } = useNotifications();
  return (data ?? []).filter((n) => !n.read).length;
}

/** Mark notifications read. Call `mutate([])` to mark all. */
export function useMarkNotificationsRead() {
  const mcp = useMCP();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[] = []) => mcp.markNotificationsRead(ids),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}
