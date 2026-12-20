import { cornersToBox } from "../../geometry/geodesy";
import type { GeoPosition } from "../../types";
import type { ShapeDraft } from "../DrawingTool";
import { DragShapeTool } from "./DragShapeTool";
import { MIN_SIZE_METERS } from "./constants";

/** Drag between opposite corners. */
export class RectangleTool extends DragShapeTool {
  protected build(anchor: GeoPosition, current: GeoPosition): ShapeDraft | null {
    const box = cornersToBox(anchor, current);
    if (box.widthMeters < MIN_SIZE_METERS || box.heightMeters < MIN_SIZE_METERS) return null;
    return {
      kind: "rectangle",
      center: box.center,
      widthMeters: box.widthMeters,
      heightMeters: box.heightMeters,
    };
  }
}
