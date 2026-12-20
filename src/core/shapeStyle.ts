import type { MapShape } from "./types";

export const SHAPE_DEFAULTS = {
  color: "#1e88e5",
  width: 3,
  fillOpacity: 0.3,
} as const;

export interface ResolvedShapeStyle {
  readonly color: string;
  readonly width: number;
  readonly fillColor: string;
  readonly fillOpacity: number;
}

/** Single source of truth for style defaults, shared by every engine. */
export function resolveShapeStyle(shape: MapShape): ResolvedShapeStyle {
  const color = shape.color ?? SHAPE_DEFAULTS.color;
  const width = shape.width ?? SHAPE_DEFAULTS.width;
  if (shape.kind === "polyline") {
    return { color, width, fillColor: color, fillOpacity: 0 };
  }
  return {
    color,
    width,
    fillColor: shape.fillColor ?? color,
    fillOpacity: shape.fillOpacity ?? SHAPE_DEFAULTS.fillOpacity,
  };
}
