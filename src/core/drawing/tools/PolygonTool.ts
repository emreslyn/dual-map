import type { GeoPosition } from "../../types";
import type { ShapeDraft } from "../DrawingTool";
import { VertexTool } from "./VertexTool";

export class PolygonTool extends VertexTool {
  protected build(points: readonly GeoPosition[]): ShapeDraft | null {
    return points.length >= 3 ? { kind: "polygon", outer: [...points] } : null;
  }

  /** Show a plain line until there are enough points for a polygon. */
  protected override buildPreview(points: readonly GeoPosition[]): ShapeDraft | null {
    if (points.length === 2) return { kind: "polyline", positions: [...points] };
    return this.build(points);
  }
}
