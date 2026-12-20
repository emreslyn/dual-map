const EARTH_CIRCUMFERENCE_M = 40_075_016.686;
const TILE_SIZE_PX = 512; // MapLibre convention

/**
 * Converts between web-mercator zoom levels (2D) and camera distance (3D)
 * so both engines can show the same area when the user switches mode.
 */
export class ZoomHeightConverter {
  /** @param verticalFovRad camera vertical field of view in radians */
  constructor(private readonly verticalFovRad: number) {}

  zoomToDistance(zoom: number, latDeg: number, viewportHeightPx: number): number {
    const metersPerPixel = this.metersPerPixel(zoom, latDeg);
    const visibleMeters = metersPerPixel * viewportHeightPx;
    return visibleMeters / (2 * Math.tan(this.verticalFovRad / 2));
  }

  distanceToZoom(distance: number, latDeg: number, viewportHeightPx: number): number {
    const visibleMeters = 2 * distance * Math.tan(this.verticalFovRad / 2);
    const metersPerPixel = visibleMeters / viewportHeightPx;
    const equatorMpp = EARTH_CIRCUMFERENCE_M / TILE_SIZE_PX;
    return Math.log2((equatorMpp * Math.cos((latDeg * Math.PI) / 180)) / metersPerPixel);
  }

  private metersPerPixel(zoom: number, latDeg: number): number {
    const cosLat = Math.cos((latDeg * Math.PI) / 180);
    return (EARTH_CIRCUMFERENCE_M * cosLat) / (TILE_SIZE_PX * 2 ** zoom);
  }
}
