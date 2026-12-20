import type { MapMarker, MapShape, Unsubscribe } from "../types";
import type { DrawingEngine } from "./DrawingEngine";

/** What the drawing session needs from the map application (MapController fits). */
export interface DrawingHost {
  readonly drawing: DrawingEngine | null;
  addShape(shape: MapShape): void;
  removeShape(id: string): void;
  addMarker(marker: MapMarker): void;
  removeMarker(id: string): void;
  batch(work: () => void): void;
  /** Fired after a new engine (2D/3D) has been mounted. */
  onEngineChange(listener: () => void): Unsubscribe;
}
