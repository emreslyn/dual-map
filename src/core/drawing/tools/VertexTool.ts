import type { GeoPosition } from "../../types";
import { BaseDrawingTool, type ShapeDraft } from "../DrawingTool";

/** Click-per-vertex tools (polyline, polygon). Double-click or Enter finishes. */
export abstract class VertexTool extends BaseDrawingTool {
  private vertices: GeoPosition[] = [];

  /** Final geometry, or null when there are not enough vertices. */
  protected abstract build(points: readonly GeoPosition[]): ShapeDraft | null;

  /** Rubber-band preview; defaults to the final geometry. */
  protected buildPreview(points: readonly GeoPosition[]): ShapeDraft | null {
    return this.build(points);
  }

  override onClick(position: GeoPosition): void {
    this.vertices.push(position);
    this.sink.preview(this.buildPreview(this.vertices));
  }

  override onPointerMove(position: GeoPosition): void {
    if (this.vertices.length === 0) return;
    this.sink.preview(this.buildPreview([...this.vertices, position]));
  }

  override onDoubleClick(_position: GeoPosition): void {
    this.vertices.pop(); // the two clicks of the double-click added a duplicate
    this.finish();
  }

  override finish(): void {
    const draft = this.build(this.vertices);
    this.reset();
    if (draft) this.sink.commitShape(draft);
  }

  override reset(): void {
    this.vertices = [];
    this.sink.preview(null);
  }
}
