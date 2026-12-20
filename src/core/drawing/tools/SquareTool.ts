import { localOffset, offsetPosition } from "../../geometry/geodesy";
import type { GeoPosition } from "../../types";
import type { ShapeDraft } from "../DrawingTool";
import { DragShapeTool } from "./DragShapeTool";
import { MIN_SIZE_METERS } from "./constants";

/** Drag from a corner; the side is the longer of the two drag extents. */
export class SquareTool extends DragShapeTool {
  protected build(anchor: GeoPosition, current: GeoPosition): ShapeDraft | null {
    const { east, north } = localOffset(anchor, current);
    const sideMeters = Math.max(Math.abs(east), Math.abs(north));
    if (sideMeters < MIN_SIZE_METERS) return null;
    const center = offsetPosition(
      anchor,
      (Math.sign(east) * sideMeters) / 2,
      (Math.sign(north) * sideMeters) / 2,
    );
    return { kind: "square", center, sideMeters };
  }
}
