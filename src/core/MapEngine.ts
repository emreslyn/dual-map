import type { DrawingEngine } from "./drawing/DrawingEngine";
import type {
  FlyToOptions,
  MapMarker,
  MapShape,
  Unsubscribe,
  ViewChangeListener,
  ViewState,
} from "./types";

/** Interface segregation: small capabilities that engines combine. */
export interface MapLifecycle {
  mount(container: HTMLElement, initialView: ViewState): void;
  destroy(): void;
}

export interface MapViewport {
  getView(): ViewState;
  setView(view: ViewState): void;
  flyTo(view: ViewState, options?: FlyToOptions): void;
  onViewChange(listener: ViewChangeListener): Unsubscribe;
}

export interface MapMarkerLayer {
  addMarker(marker: MapMarker): void;
  removeMarker(id: string): void;
  clearMarkers(): void;
}

export interface MapShapeLayer {
  addShape(shape: MapShape): void;
  removeShape(id: string): void;
  clearShapes(): void;
}

/** Lets callers group many changes so engines can apply them efficiently. */
export interface MapBatching {
  batch(work: () => void): void;
}

/** Drawing input is its own interface; engines just expose it. */
export interface MapDrawingSupport {
  readonly drawing: DrawingEngine;
}

/** The only abstraction the rest of the app depends on. */
export interface MapEngine extends MapLifecycle, MapViewport, MapMarkerLayer, MapShapeLayer, MapBatching, MapDrawingSupport {}
