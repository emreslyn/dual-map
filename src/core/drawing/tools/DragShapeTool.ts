import type { GeoPosition } from "../../types";
import { BaseDrawingTool, type ShapeDraft } from "../DrawingTool";

/** Press-drag-release tools (circle, ellipse, rectangle, square). */
export abstract class DragShapeTool extends BaseDrawingTool {
  private anchor: GeoPosition | null = null;

  /** Geometry for the drag from anchor to current; null when degenerate. */
  protected abstract build(anchor: GeoPosition, current: GeoPosition): ShapeDraft | null;

  override onPointerDown(position: GeoPosition): void {
    this.anchor = position;
  }

  override onPointerMove(position: GeoPosition): void {
    if (!this.anchor) return;
    this.sink.preview(this.build(this.anchor, position));
  }

  override onPointerUp(position: GeoPosition): void {
    if (!this.anchor) return;
    const draft = this.build(this.anchor, position);
    this.reset();
    if (draft) this.sink.commitShape(draft);
  }

  override reset(): void {
    this.anchor = null;
    this.sink.preview(null);
  }
}
