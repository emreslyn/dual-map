import type { ShapeDraft } from "../drawing/DrawingTool";
import type { GeoExtent, GeometryKind, GeoPosition } from "../types";

export type GeneratedGeometry =
  | { readonly type: "point"; readonly position: GeoPosition }
  | { readonly type: "shape"; readonly draft: ShapeDraft };

/** Produces geometry only; id and styling are applied by the drawing session. */
export interface GeometryGenerator {
  generate(kind: GeometryKind, count: number, extent: GeoExtent): GeneratedGeometry[];
}
