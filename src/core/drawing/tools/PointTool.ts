import type { GeoPosition } from "../../types";
import { BaseDrawingTool } from "../DrawingTool";

export class PointTool extends BaseDrawingTool {
  override onClick(position: GeoPosition): void {
    this.sink.commitPoint(position);
  }
}
