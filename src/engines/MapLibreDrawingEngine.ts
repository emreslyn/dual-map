import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";

import type { DrawingEngine, DrawingInputHandler } from "../core/drawing/DrawingEngine";
import type { GeoPosition } from "../core/types";

/** 2D DrawingEngine: MapLibre mouse events -> geographic positions. */
export class MapLibreDrawingEngine implements DrawingEngine {
  private handler: DrawingInputHandler | null = null;

  private readonly onClick = (e: MapMouseEvent) => this.handler?.onClick(this.toPosition(e));
  private readonly onDoubleClick = (e: MapMouseEvent) => this.handler?.onDoubleClick(this.toPosition(e));
  private readonly onDown = (e: MapMouseEvent) => this.handler?.onPointerDown(this.toPosition(e));
  private readonly onMove = (e: MapMouseEvent) => this.handler?.onPointerMove(this.toPosition(e));
  private readonly onUp = (e: MapMouseEvent) => this.handler?.onPointerUp(this.toPosition(e));

  constructor(private readonly map: MapLibreMap) {}

  get isEnabled(): boolean {
    return this.handler !== null;
  }

  enable(handler: DrawingInputHandler): void {
    this.disable();
    this.handler = handler;
    this.setGesturesEnabled(false);
    this.map.getCanvas().style.cursor = "crosshair";
    this.map.on("click", this.onClick);
    this.map.on("dblclick", this.onDoubleClick);
    this.map.on("mousedown", this.onDown);
    this.map.on("mousemove", this.onMove);
    this.map.on("mouseup", this.onUp);
  }

  disable(): void {
    if (!this.handler) return;
    this.map.off("click", this.onClick);
    this.map.off("dblclick", this.onDoubleClick);
    this.map.off("mousedown", this.onDown);
    this.map.off("mousemove", this.onMove);
    this.map.off("mouseup", this.onUp);
    this.map.getCanvas().style.cursor = "";
    this.setGesturesEnabled(true);
    this.handler = null;
  }

  /** Scroll-zoom stays on; gestures that would fight with drawing are suspended. */
  private setGesturesEnabled(enabled: boolean): void {
    const handlers = [this.map.dragPan, this.map.dragRotate, this.map.doubleClickZoom, this.map.boxZoom];
    handlers.forEach((h) => (enabled ? h.enable() : h.disable()));
  }

  private toPosition(e: MapMouseEvent): GeoPosition {
    return { lng: e.lngLat.lng, lat: e.lngLat.lat };
  }
}
