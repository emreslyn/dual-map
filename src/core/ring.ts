import type { GeoPosition } from "./types";

/** Returns a ring whose last point equals its first (GeoJSON requirement). */
export function closeRing(ring: readonly GeoPosition[]): GeoPosition[] {
  if (ring.length === 0) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first.lng === last.lng && first.lat === last.lat ? [...ring] : [...ring, first];
}
