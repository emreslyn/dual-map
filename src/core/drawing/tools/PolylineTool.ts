import type { GeoPosition } from "../../types";
import type { ShapeDraft } from "../DrawingTool";
import { VertexTool } from "./VertexTool";

export class PolylineTool extends VertexTool {
  protected build(points: readonly GeoPosition[]): ShapeDraft | null {
    return points.length >= 2 ? { kind: "polyline", positions: [...points] } : null;
  }
}
