import type { FillStyle, GeometryKind, GeoPosition, MapShape } from "../types";
import type { DrawingInputHandler } from "./DrawingEngine";

type Draft<T> = T extends unknown ? Omit<T, "id" | keyof FillStyle> : never;

/** Pure geometry produced by a tool; id and style are added by the session. */
export type ShapeDraft = Draft<MapShape>;

/** What a tool is allowed to do with the outside world. */
export interface DrawingSink {
  preview(draft: ShapeDraft | null): void;
  commitShape(draft: ShapeDraft): void;
  commitPoint(position: GeoPosition): void;
}

export interface DrawingTool extends DrawingInputHandler {
  /** Discard any in-progress drawing. */
  reset(): void;
  /** Complete the in-progress drawing (Enter / Finish button). */
  finish(): void;
}

export interface DrawingToolDescriptor {
  readonly id: GeometryKind;
  readonly label: string;
  readonly hint: string;
  create(sink: DrawingSink): DrawingTool;
}

/** Convenience base so tools only implement the events they care about. */
export abstract class BaseDrawingTool implements DrawingTool {
  constructor(protected readonly sink: DrawingSink) {}

  onClick(_position: GeoPosition): void {}
  onDoubleClick(_position: GeoPosition): void {}
  onPointerDown(_position: GeoPosition): void {}
  onPointerMove(_position: GeoPosition): void {}
  onPointerUp(_position: GeoPosition): void {}
  reset(): void {}
  finish(): void {}
}
