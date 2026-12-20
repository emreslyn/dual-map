import type { GeoPosition } from "../types";

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;
const wrapLng = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

export interface LocalOffset {
  readonly east: number;
  readonly north: number;
}

export interface Box {
  readonly center: GeoPosition;
  readonly widthMeters: number;
  readonly heightMeters: number;
}

/**
 * Local tangent-plane (equirectangular) helpers around an origin.
 * Accurate enough for shapes up to a few hundred km; larger shapes are approximated.
 */
export function offsetPosition(origin: GeoPosition, eastM: number, northM: number): GeoPosition {
  const lat = origin.lat + toDeg(northM / EARTH_RADIUS_M);
  const lng = origin.lng + toDeg(eastM / (EARTH_RADIUS_M * Math.cos(toRad(origin.lat))));
  return { lng: wrapLng(lng), lat };
}

export function localOffset(origin: GeoPosition, target: GeoPosition): LocalOffset {
  const north = toRad(target.lat - origin.lat) * EARTH_RADIUS_M;
  const east = toRad(wrapLng(target.lng - origin.lng)) * EARTH_RADIUS_M * Math.cos(toRad(origin.lat));
  return { east, north };
}

export function distanceMeters(a: GeoPosition, b: GeoPosition): number {
  const { east, north } = localOffset(a, b);
  return Math.hypot(east, north);
}

/** Axis-aligned box (in the local frame) spanned by two opposite corners. */
export function cornersToBox(a: GeoPosition, b: GeoPosition): Box {
  const { east, north } = localOffset(a, b);
  return {
    center: offsetPosition(a, east / 2, north / 2),
    widthMeters: Math.abs(east),
    heightMeters: Math.abs(north),
  };
}
