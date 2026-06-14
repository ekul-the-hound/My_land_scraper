/**
 * MCP client as React context.
 *
 * `MCPProvider` injects an MCPClient instance (the shared singleton by default,
 * or a custom one for tests). `useMCP()` reads it back. Centralizing the client
 * here means tests can swap in a mock-configured client by wrapping a subtree,
 * with no module mocking.
 *
 * This module also owns the React Query key registry so invalidation stays
 * consistent across hooks (e.g. saving a property invalidates `saved` and
 * `candidates`).
 */
import { createContext, createElement, useContext, type ReactNode } from "react";

import { mcpClient, type MCPClient } from "@/services/mcp_client";

// --------------------------------------------------------------------------
// Query keys
// --------------------------------------------------------------------------
export const queryKeys = {
  search: (area: string) => ["search", area] as const,
  areaStats: (area: string, type: string) =>
    ["areaStats", area, type] as const,
  underpriced: (
    area: string,
    minAcres: number,
    maxAcres: number,
    threshold: number,
  ) => ["underpriced", area, minAcres, maxAcres, threshold] as const,
  outskirts: (city: string, drive: number, minAcres: number) =>
    ["outskirts", city, drive, minAcres] as const,
  details: (id: string) => ["details", id] as const,
  saved: ["saved"] as const,
  candidates: (area?: string | null) =>
    ["candidates", area ?? "all"] as const,
  markers: (ids: string[]) => ["markers", ...ids] as const,
  scans: ["scans"] as const,
  scanHistory: (area?: string | null) =>
    ["scanHistory", area ?? "all"] as const,
  scheduledScans: ["scheduledScans"] as const,
  notifications: ["notifications"] as const,
} as const;

// --------------------------------------------------------------------------
// Context
// --------------------------------------------------------------------------
const MCPContext = createContext<MCPClient | null>(null);

export interface MCPProviderProps {
  children: ReactNode;
  /** Override the client (e.g. a mock-configured MCPClient in tests). */
  client?: MCPClient;
}

export function MCPProvider({ children, client }: MCPProviderProps) {
  return createElement(
    MCPContext.Provider,
    { value: client ?? mcpClient },
    children,
  );
}

/**
 * Access the MCP client. Falls back to the shared singleton when no provider
 * is mounted, so hooks work in isolation, but using MCPProvider is preferred.
 */
export function useMCP(): MCPClient {
  return useContext(MCPContext) ?? mcpClient;
}