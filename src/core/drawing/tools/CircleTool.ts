import { distanceMeters } from "../../geometry/geodesy";
import type { GeoPosition } from "../../types";
import type { ShapeDraft } from "../DrawingTool";
import { DragShapeTool } from "./DragShapeTool";
import { MIN_SIZE_METERS } from "./constants";

/** Press at the center, drag to set the radius. */
export class CircleTool extends DragShapeTool {
  protected build(anchor: GeoPosition, current: GeoPosition): ShapeDraft | null {
    const radiusMeters = distanceMeters(anchor, current);
    return radiusMeters < MIN_SIZE_METERS ? null : { kind: "circle", center: anchor, radiusMeters };
  }
}
