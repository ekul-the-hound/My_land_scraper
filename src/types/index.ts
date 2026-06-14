/**
 * Zod schemas + inferred types.
 *
 * These mirror the Pydantic models in the Land.com MCP backend
 * (models/property.py and models/schemas.py). Snake_case field names are
 * preserved so payloads validate without remapping. Datetimes arrive as
 * ISO 8601 strings (the backend's field_serializer emits .isoformat()).
 */
import { z } from "zod";

// --- core domain ----------------------------------------------------------

export const propertySchema = z.object({
  property_id: z.string(),
  price: z.number().nonnegative(),
  acres: z.number().positive(),
  price_per_acre: z.number().nonnegative(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  listing_url: z.string(),
  broker_name: z.string(),
  broker_phone: z.string(),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  boundary_polygon: z
    .array(z.record(z.string(), z.number()))
    .nullable()
    .optional(),
  utilities: z.string().nullable().optional(),
  zoning: z.string().nullable().optional(),
  year_built: z.number().int().nullable().optional(),
  lot_shape: z.string().nullable().optional(),
  property_type: z.string(),
  found_date: z.string(),
  area_name: z.string().nullable().optional(),
});
export type Property = z.infer<typeof propertySchema>;

export const propertyDetailsSchema = propertySchema.extend({
  description: z.string(),
  tax_history: z.array(z.record(z.string(), z.unknown())).default([]),
  price_history: z.array(z.record(z.string(), z.unknown())).default([]),
  school_district: z.string().nullable().optional(),
  flood_zone: z.string().nullable().optional(),
  easements: z.array(z.string()).nullable().optional(),
});
export type PropertyDetails = z.infer<typeof propertyDetailsSchema>;

export const underpricedPropertySchema = propertySchema.extend({
  underprice_score: z.number().min(0).max(100),
  discount_percentage: z.number(),
  area_avg_price_per_acre: z.number().nonnegative(),
  is_outskirts: z.boolean(),
  drive_time_to_city_min: z.number().nonnegative().nullable().optional(),
});
export type UnderpricedProperty = z.infer<typeof underpricedPropertySchema>;

export const areaStatsSchema = z.object({
  area_name: z.string(),
  avg_price_per_acre: z.number().nonnegative(),
  median_price_per_acre: z.number().nonnegative(),
  min_price_per_acre: z.number().nonnegative(),
  max_price_per_acre: z.number().nonnegative(),
  total_listings: z.number().int().nonnegative(),
  std_dev_price_per_acre: z.number().nonnegative(),
  date_computed: z.string(),
  sample_size: z.number().int().nonnegative(),
});
export type AreaStats = z.infer<typeof areaStatsSchema>;

export const mapMarkerSchema = z.object({
  property_id: z.string(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  price: z.number().nonnegative(),
  acres: z.number().positive(),
  price_per_acre: z.number().nonnegative(),
  label: z.string(),
  underprice_score: z.number().min(0).max(100).nullable().optional(),
  is_saved: z.boolean().default(false),
  is_outskirts: z.boolean().default(false),
});
export type MapMarker = z.infer<typeof mapMarkerSchema>;

export const savedPropertySchema = z.object({
  property_id: z.string(),
  saved_date: z.string(),
  notes: z.string().default(""),
  property: propertySchema,
});
export type SavedProperty = z.infer<typeof savedPropertySchema>;

export const scanConfigSchema = z.object({
  area_name: z.string(),
  area: z.string(),
  area_type: z.string(),
  min_acres: z.number().positive(),
  max_acres: z.number().positive(),
  max_price: z.number().nonnegative(),
  discount_threshold: z.number().min(0).max(1),
  max_drive_time_min: z.number().positive().nullable().optional(),
  schedule: z.string(),
});
export type ScanConfig = z.infer<typeof scanConfigSchema>;

export const scanResultSchema = z.object({
  scan_id: z.string(),
  area_name: z.string(),
  properties_found: z.number().int().nonnegative(),
  underpriced_count: z.number().int().nonnegative(),
  outskirts_count: z.number().int().nonnegative(),
  timestamp: z.string(),
  duration_seconds: z.number().nonnegative(),
  config: scanConfigSchema,
  properties: z.array(propertySchema).default([]),
});
export type ScanResult = z.infer<typeof scanResultSchema>;

// area_type is "outskirts" | "county" | "radius" | "city" per the backend docstring
export const searchQuerySchema = z.object({
  area: z.string(),
  min_acres: z.number().positive().nullable().optional(),
  max_acres: z.number().positive().nullable().optional(),
  max_price: z.number().nonnegative().nullable().optional(),
  min_price: z.number().nonnegative().nullable().optional(),
  property_types: z.array(z.string()).nullable().optional(),
  area_type: z.string(),
  radius_miles: z.number().positive().nullable().optional(),
  max_drive_time_min: z.number().positive().nullable().optional(),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

// --- MCP tool output envelopes (models/schemas.py) ------------------------

export const searchAreaOutputSchema = z.object({
  properties: z.array(propertySchema),
  total_count: z.number().int().nonnegative(),
});
export type SearchAreaOutput = z.infer<typeof searchAreaOutputSchema>;

export const getAreaStatsOutputSchema = z.object({ stats: areaStatsSchema });
export type GetAreaStatsOutput = z.infer<typeof getAreaStatsOutputSchema>;

export const findUnderpricedOutputSchema = z.object({
  properties: z.array(underpricedPropertySchema),
  area_stats: areaStatsSchema,
});
export type FindUnderpricedOutput = z.infer<typeof findUnderpricedOutputSchema>;

export const filterOutskirtsOutputSchema = z.object({
  properties: z.array(propertySchema),
});
export type FilterOutskirtsOutput = z.infer<typeof filterOutskirtsOutputSchema>;

export const getPropertyDetailsOutputSchema = z.object({
  property: propertyDetailsSchema,
});
export type GetPropertyDetailsOutput = z.infer<
  typeof getPropertyDetailsOutputSchema
>;

export const runAreaScanOutputSchema = z.object({ result: scanResultSchema });
export type RunAreaScanOutput = z.infer<typeof runAreaScanOutputSchema>;

export const savePropertyOutputSchema = z.object({
  success: z.boolean(),
  saved_count: z.number().int().nonnegative(),
});
export type SavePropertyOutput = z.infer<typeof savePropertyOutputSchema>;

export const getSavedPropertiesOutputSchema = z.object({
  properties: z.array(savedPropertySchema),
});
export type GetSavedPropertiesOutput = z.infer<
  typeof getSavedPropertiesOutputSchema
>;

export const getCandidatesOutputSchema = z.object({
  properties: z.array(underpricedPropertySchema),
});
export type GetCandidatesOutput = z.infer<typeof getCandidatesOutputSchema>;

export const getMapMarkersOutputSchema = z.object({
  markers: z.array(mapMarkerSchema),
});
export type GetMapMarkersOutput = z.infer<typeof getMapMarkersOutputSchema>;

// Scan history isn't a dedicated MCP tool in the backend yet; the dashboard
// reads scan records through the same client. Shape kept local for now.
export const scanRecordSchema = z.object({
  scan_id: z.string(),
  area_name: z.string(),
  properties_found: z.number().int().nonnegative(),
  underpriced_count: z.number().int().nonnegative(),
  outskirts_count: z.number().int().nonnegative(),
  timestamp: z.string(),
  duration_seconds: z.number().nonnegative(),
});
export type ScanRecord = z.infer<typeof scanRecordSchema>;

// Scheduled scans: a saved ScanConfig plus scheduler bookkeeping. The Python
// scheduler service owns these; the bridge exposes get/add/update/remove tools.
export const SCHEDULE_OPTIONS = ["6h", "12h", "daily", "weekly"] as const;
export type Schedule = (typeof SCHEDULE_OPTIONS)[number];

export const scheduledScanSchema = z.object({
  scan_id: z.string(),
  area_name: z.string(),
  schedule: z.string(), // one of SCHEDULE_OPTIONS
  enabled: z.boolean().default(true),
  config: scanConfigSchema,
  last_run: z.string().nullable().optional(), // ISO 8601 or null if never run
  next_run: z.string().nullable().optional(), // ISO 8601
  last_properties_found: z.number().int().nonnegative().nullable().optional(),
  last_underpriced_count: z.number().int().nonnegative().nullable().optional(),
  last_outskirts_count: z.number().int().nonnegative().nullable().optional(),
});
export type ScheduledScan = z.infer<typeof scheduledScanSchema>;

// Payload for creating/updating a scheduled scan. scan_id is server-assigned
// on create; supplied on update.
export const scheduledScanInputSchema = z.object({
  scan_id: z.string().optional(),
  schedule: z.enum(SCHEDULE_OPTIONS),
  enabled: z.boolean().default(true),
  config: scanConfigSchema,
});
export type ScheduledScanInput = z.infer<typeof scheduledScanInputSchema>;

// In-app notifications emitted by the scheduler when a scan finds new
// underpriced/outskirts parcels.
export const notificationSchema = z.object({
  id: z.string(),
  created_at: z.string(), // ISO 8601
  scan_id: z.string(),
  area_name: z.string(),
  kind: z.enum(["underpriced", "outskirts", "scan_complete", "error"]),
  message: z.string(),
  property_ids: z.array(z.string()).default([]),
  read: z.boolean().default(false),
});
export type Notification = z.infer<typeof notificationSchema>;