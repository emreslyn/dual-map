import type { GeoExtent, ViewState } from "../core/types";

export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";

/** Must match the copy destination in vite.config.ts */
export const CESIUM_BASE_URL = "/cesiumStatic";

/** Must match the copy destination in vite.config.ts */
export const MAPLIBRE_WORKER_URL = "/maplibreStatic/maplibre-gl-worker.mjs";

/** Approximate bounding box of Turkey (not the exact border). */
export const TURKEY_EXTENT: GeoExtent = { west: 26.0, south: 36.0, east: 44.8, north: 42.0 };

export const TURKEY_VIEW: ViewState = {
  center: { lng: 35.4, lat: 39.0 },
  zoom: 5,
  bearing: 0,
  pitch: 0,
};

/** The sample data lives in Turkey, so the app opens there. */
export const DEFAULT_VIEW: ViewState = TURKEY_VIEW;
