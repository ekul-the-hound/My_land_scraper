/**
 * Property-data hooks built on React Query v5.
 *
 * Each hook is a typed useQuery wrapper keyed via queryKeys, so caching and
 * invalidation are consistent app-wide. Hooks that depend on user input stay
 * disabled until the input is present, exposing React Query's loading/error
 * state (isPending / isError / error) straight through to the caller.
 */
import { useQuery } from "@tanstack/react-query";

import { queryKeys, useMCP } from "./useMCP";
import type { SearchQuery } from "@/types";

/** Search Land.com for an area; cached under the area name. */
export function useSearchProperties(query: SearchQuery | null) {
  const mcp = useMCP();
  return useQuery({
    queryKey: query ? queryKeys.search(query.area) : ["search", "idle"],
    queryFn: () => mcp.searchArea(query!),
    enabled: query != null,
  });
}

/** Full detail page for one property; disabled until an id is provided. */
export function usePropertyDetails(propertyId: string | null) {
  const mcp = useMCP();
  return useQuery({
    queryKey: propertyId ? queryKeys.details(propertyId) : ["details", "idle"],
    queryFn: () => mcp.getPropertyDetails(propertyId!),
    enabled: propertyId != null,
  });
}

/** Underpriced listings for an area + acreage band. */
export function useUnderpriced(
  area: string,
  minAcres: number,
  maxAcres: number,
  discountThreshold = 0.2,
) {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.underpriced(area, minAcres, maxAcres, discountThreshold),
    queryFn: () =>
      mcp.findUnderpriced(area, minAcres, maxAcres, discountThreshold),
    enabled: area.trim().length > 0,
  });
}

/** Larger parcels within a drive-time radius of a city. */
export function useOutskirts(
  city: string,
  maxDriveTimeMin = 30,
  minAcres = 5,
) {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.outskirts(city, maxDriveTimeMin, minAcres),
    queryFn: () => mcp.filterOutskirts(city, maxDriveTimeMin, minAcres),
    enabled: city.trim().length > 0,
  });
}

// -- supporting read hooks used by the dashboard pages ---------------------

/** Price-per-acre statistics for an area + property type. */
export function useAreaStats(area: string, propertyType = "residential_land") {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.areaStats(area, propertyType),
    queryFn: () => mcp.getAreaStats(area, propertyType),
    enabled: area.trim().length > 0,
  });
}

/** Scored candidate listings, optionally filtered to an area. */
export function useCandidates(area?: string | null) {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.candidates(area),
    queryFn: () => mcp.getCandidates(area ?? null),
  });
}

/** Map markers for a set of property ids; disabled when the list is empty. */
export function useMapMarkers(propertyIds: string[]) {
  const mcp = useMCP();
  return useQuery({
    queryKey: queryKeys.markers(propertyIds),
    queryFn: () => mcp.getMapMarkers(propertyIds),
    enabled: propertyIds.length > 0,
  });
}
