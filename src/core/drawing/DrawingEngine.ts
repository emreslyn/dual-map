import type { GeoPosition } from "../types";

/** Map pointer input translated to geographic coordinates. */
export interface DrawingInputHandler {
  onClick(position: GeoPosition): void;
  onDoubleClick(position: GeoPosition): void;
  onPointerDown(position: GeoPosition): void;
  onPointerMove(position: GeoPosition): void;
  onPointerUp(position: GeoPosition): void;
}

/**
 * Everything that is engine-specific about drawing: capturing pointer input
 * as geographic positions and suspending camera gestures. All drawing logic
 * (tools, previews, styling) is engine-agnostic and lives in DrawingSession.
 */
export interface DrawingEngine {
  readonly isEnabled: boolean;
  /** Route pointer input to the handler and suspend pan/rotate gestures. */
  enable(handler: DrawingInputHandler): void;
  /** Stop routing input and restore camera gestures. */
  disable(): void;
}
