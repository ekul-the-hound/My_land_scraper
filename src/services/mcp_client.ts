/**
 * MCP client service.
 *
 * The Land.com backend (servers/mcp_server.py) is a FastMCP server that speaks
 * the MCP protocol over stdio. A browser can't open a stdio transport, so this
 * client targets a thin HTTP bridge that forwards JSON tool calls to the server
 * and returns each tool's structured Output model.
 *
 * Bridge contract (one endpoint):
 *   POST {baseUrl}/tools/call
 *   body: { "tool": "find_underpriced", "args": { ... } }
 *   200:  <the tool's Output model as JSON>   e.g. FindUnderpricedOutput
 *   4xx/5xx: { "error": "message" }
 *
 * Every response is parsed through the matching Zod schema, so malformed
 * payloads fail loudly at the boundary instead of leaking `any` into the UI.
 */
import { z } from "zod";
import {
  findUnderpricedOutputSchema,
  filterOutskirtsOutputSchema,
  getAreaStatsOutputSchema,
  getCandidatesOutputSchema,
  getMapMarkersOutputSchema,
  getPropertyDetailsOutputSchema,
  getSavedPropertiesOutputSchema,
  runAreaScanOutputSchema,
  savePropertyOutputSchema,
  searchAreaOutputSchema,
  scanRecordSchema,
  scheduledScanSchema,
  notificationSchema,
  type FindUnderpricedOutput,
  type FilterOutskirtsOutput,
  type GetAreaStatsOutput,
  type GetCandidatesOutput,
  type GetMapMarkersOutput,
  type GetPropertyDetailsOutput,
  type GetSavedPropertiesOutput,
  type RunAreaScanOutput,
  type SavePropertyOutput,
  type ScanConfig,
  type ScanRecord,
  type ScheduledScan,
  type ScheduledScanInput,
  type Notification,
  type SearchAreaOutput,
  type SearchQuery,
} from "@/types";
import * as mock from "./mock";

// --------------------------------------------------------------------------
// Configuration
// --------------------------------------------------------------------------
/** Resolve the bridge base URL: explicit arg > env var > localhost:8000. */
function resolveBaseUrl(explicit?: string): string {
  const fromEnv = import.meta.env.VITE_MCP_BASE as string | undefined;
  return (explicit ?? fromEnv ?? "http://localhost:8000").replace(/\/+$/, "");
}

const USE_MOCK =
  (import.meta.env.VITE_USE_MOCK as string | undefined) === "true";

export interface MCPClientOptions {
  /** Bridge base URL. Defaults to VITE_MCP_BASE, then http://localhost:8000. */
  baseUrl?: string;
  /** Number of *retries* after the first attempt fails. Default 2 (3 tries). */
  retries?: number;
  /** Base backoff in ms; doubles each retry. Default 300. */
  retryBackoffMs?: number;
  /** Per-request timeout in ms. Default 15000. */
  timeoutMs?: number;
  /** Force mock data regardless of env (handy for tests/Storybook). */
  useMock?: boolean;
}

// --------------------------------------------------------------------------
// Structured error
// --------------------------------------------------------------------------
export type MCPErrorKind =
  | "network" // fetch threw / timed out / unreachable
  | "http" // non-2xx response
  | "validation" // response didn't match the Zod schema
  | "unknown";

/** Structured error the UI can branch on (kind) and display (message). */
export class MCPError extends Error {
  constructor(
    message: string,
    readonly tool: string,
    readonly kind: MCPErrorKind,
    readonly status?: number,
    readonly attempts?: number,
  ) {
    super(message);
    this.name = "MCPError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Network/HTTP-5xx failures are worth retrying; 4xx and validation are not. */
function isRetryable(err: unknown): boolean {
  if (err instanceof MCPError) {
    if (err.kind === "network") return true;
    if (err.kind === "http") return (err.status ?? 0) >= 500;
    return false; // validation, 4xx, unknown
  }
  return true; // unexpected throw — give it another shot
}

// --------------------------------------------------------------------------
// Client
// --------------------------------------------------------------------------
export class MCPClient {
  readonly baseUrl: string;
  private readonly retries: number;
  private readonly backoff: number;
  private readonly timeoutMs: number;
  private readonly useMock: boolean;

  constructor(opts: MCPClientOptions = {}) {
    this.baseUrl = resolveBaseUrl(opts.baseUrl);
    this.retries = opts.retries ?? 2;
    this.backoff = opts.retryBackoffMs ?? 300;
    this.timeoutMs = opts.timeoutMs ?? 15_000;
    this.useMock = opts.useMock ?? USE_MOCK;
  }

  /** Single HTTP attempt. Throws a typed MCPError on any failure. */
  private async attempt<S extends z.ZodTypeAny>(
    tool: string,
    args: Record<string, unknown>,
    schema: S,
  ): Promise<z.output<S>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/tools/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool, args }),
        signal: controller.signal,
      });
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      throw new MCPError(
        aborted ? `Request timed out after ${this.timeoutMs}ms` : "Network request failed",
        tool,
        "network",
      );
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body?.error) detail = String(body.error);
      } catch {
        /* non-JSON error body */
      }
      throw new MCPError(detail, tool, "http", res.status);
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new MCPError("Response was not valid JSON", tool, "validation", res.status);
    }

    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
        .join("; ");
      throw new MCPError(`Response failed validation: ${issues}`, tool, "validation");
    }
    return parsed.data;
  }

  /**
   * Call a tool with retry + backoff. On total failure, falls back to mock
   * data if the bridge looks unreachable (network errors only), so the UI
   * stays usable; otherwise re-throws the structured MCPError.
   */
  private async call<S extends z.ZodTypeAny>(
    tool: string,
    args: Record<string, unknown>,
    schema: S,
    mockFn: () => z.input<S>,
  ): Promise<z.output<S>> {
    if (this.useMock) return schema.parse(mockFn());

    const maxAttempts = this.retries + 1;
    let lastErr: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await this.attempt(tool, args, schema);
      } catch (err) {
        lastErr = err;
        const retryable = isRetryable(err) && attempt < maxAttempts;
        console.error(
          `[mcp] ${tool} attempt ${attempt}/${maxAttempts} failed` +
            (retryable ? " — retrying" : ""),
          err instanceof MCPError ? { kind: err.kind, status: err.status } : err,
        );
        if (!retryable) break;
        await sleep(this.backoff * 2 ** (attempt - 1));
      }
    }

    // Bridge unreachable across all attempts -> mock so the UI still renders.
    if (lastErr instanceof MCPError && lastErr.kind === "network") {
      console.warn(`[mcp] bridge unreachable for "${tool}", serving mock data`);
      return schema.parse(mockFn());
    }

    if (lastErr instanceof MCPError) {
      throw new MCPError(lastErr.message, tool, lastErr.kind, lastErr.status, maxAttempts);
    }
    throw new MCPError(
      lastErr instanceof Error ? lastErr.message : "Unknown error",
      tool,
      "unknown",
      undefined,
      maxAttempts,
    );
  }

  // -- the ten MCP tools ---------------------------------------------------

  searchArea(query: SearchQuery): Promise<SearchAreaOutput> {
    return this.call("search_area", { query }, searchAreaOutputSchema, () =>
      mock.searchArea(query),
    );
  }

  getAreaStats(
    area: string,
    propertyType = "residential_land",
  ): Promise<GetAreaStatsOutput> {
    return this.call(
      "get_area_stats",
      { area, property_type: propertyType },
      getAreaStatsOutputSchema,
      () => mock.getAreaStats(area, propertyType),
    );
  }

  findUnderpriced(
    area: string,
    minAcres: number,
    maxAcres: number,
    discountThreshold = 0.2,
  ): Promise<FindUnderpricedOutput> {
    return this.call(
      "find_underpriced",
      {
        area,
        min_acres: minAcres,
        max_acres: maxAcres,
        discount_threshold: discountThreshold,
      },
      findUnderpricedOutputSchema,
      () => mock.findUnderpriced(area, minAcres, maxAcres, discountThreshold),
    );
  }

  filterOutskirts(
    city: string,
    maxDriveTimeMin = 30,
    minAcres = 5,
  ): Promise<FilterOutskirtsOutput> {
    return this.call(
      "filter_outskirts",
      { city, max_drive_time_min: maxDriveTimeMin, min_acres: minAcres },
      filterOutskirtsOutputSchema,
      () => mock.filterOutskirts(city, maxDriveTimeMin, minAcres),
    );
  }

  getPropertyDetails(propertyId: string): Promise<GetPropertyDetailsOutput> {
    return this.call(
      "get_property_details",
      { property_id: propertyId },
      getPropertyDetailsOutputSchema,
      () => mock.getPropertyDetails(propertyId),
    );
  }

  runAreaScan(area: string, config: ScanConfig): Promise<RunAreaScanOutput> {
    return this.call(
      "run_area_scan",
      { area, config },
      runAreaScanOutputSchema,
      () => mock.runAreaScan(area, config),
    );
  }

  saveProperty(propertyId: string, notes = ""): Promise<SavePropertyOutput> {
    return this.call(
      "save_property",
      { property_id: propertyId, notes },
      savePropertyOutputSchema,
      () => mock.saveProperty(propertyId, notes),
    );
  }

  getSavedProperties(): Promise<GetSavedPropertiesOutput> {
    return this.call(
      "get_saved_properties",
      {},
      getSavedPropertiesOutputSchema,
      () => mock.getSavedProperties(),
    );
  }

  getCandidates(area: string | null = null): Promise<GetCandidatesOutput> {
    return this.call(
      "get_candidates",
      { area },
      getCandidatesOutputSchema,
      () => mock.getCandidates(area ?? undefined),
    );
  }

  getMapMarkers(propertyIds: string[]): Promise<GetMapMarkersOutput> {
    return this.call(
      "get_map_markers",
      { property_ids: propertyIds },
      getMapMarkersOutputSchema,
      () => mock.getMapMarkers(propertyIds),
    );
  }

  /** Not a first-class MCP tool yet; the bridge may expose it from ScanRepository. */
  getScanHistory(): Promise<ScanRecord[]> {
    return this.call(
      "get_scan_history",
      {},
      z.object({ scans: z.array(scanRecordSchema) }),
      () => ({ scans: mock.getScanHistory() }),
    ).then((r) => r.scans);
  }

  /**
   * Remove a saved property. The backend's SavedPropertyRepository has remove(),
   * but mcp_server.py doesn't expose it as a tool yet; the bridge should surface
   * it as `remove_saved`. Returns the same shape as saveProperty.
   */
  removeSaved(propertyId: string): Promise<SavePropertyOutput> {
    return this.call(
      "remove_saved",
      { property_id: propertyId },
      savePropertyOutputSchema,
      () => mock.removeSaved(propertyId),
    );
  }

  /** Scheduled scans aren't an MCP tool yet; the bridge would expose this. */
  getScheduledScans(): Promise<ScheduledScan[]> {
    return this.call(
      "get_scheduled_scans",
      {},
      z.object({ scans: z.array(scheduledScanSchema) }),
      () => ({ scans: mock.getScheduledScans() }),
    ).then((r) => r.scans);
  }

  /** Create or update a scheduled scan (scan_id present => update). */
  upsertScheduledScan(input: ScheduledScanInput): Promise<ScheduledScan> {
    return this.call(
      "upsert_scheduled_scan",
      { ...input },
      scheduledScanSchema,
      () => mock.upsertScheduledScan(input),
    );
  }

  /** Delete a scheduled scan. */
  removeScheduledScan(scanId: string): Promise<{ success: boolean }> {
    return this.call(
      "remove_scheduled_scan",
      { scan_id: scanId },
      z.object({ success: z.boolean() }),
      () => mock.removeScheduledScan(scanId),
    );
  }

  /** Trigger a scheduled scan immediately; returns the updated record. */
  runScheduledScan(scanId: string): Promise<ScheduledScan> {
    return this.call(
      "run_scheduled_scan",
      { scan_id: scanId },
      scheduledScanSchema,
      () => mock.runScheduledScan(scanId),
    );
  }

  /** In-app notifications emitted by the scheduler. */
  getNotifications(): Promise<Notification[]> {
    return this.call(
      "get_notifications",
      {},
      z.object({ notifications: z.array(notificationSchema) }),
      () => ({ notifications: mock.getNotifications() }),
    ).then((r) => r.notifications);
  }

  /** Mark notifications read (empty list => mark all). */
  markNotificationsRead(ids: string[] = []): Promise<{ updated: number }> {
    return this.call(
      "mark_notifications_read",
      { ids },
      z.object({ updated: z.number().int().nonnegative() }),
      () => mock.markNotificationsRead(ids),
    );
  }
}

// Shared singleton for app code; construct your own for custom options/tests.
export const mcpClient = new MCPClient();
export type { MCPClient as MCPClientType };