import { Map as MapLibreMap, Marker, Popup, getWorkerUrl, setWorkerUrl } from "maplibre-gl";
import type { Feature } from "geojson";
import type { GeoJSONSource, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import type { DrawingEngine } from "../core/drawing/DrawingEngine";
import type { MapEngine } from "../core/MapEngine";
import { tessellate } from "../core/geometry/tessellate";
import { MapLibreDrawingEngine } from "./MapLibreDrawingEngine";
import { closeRing } from "../core/ring";
import { assertNever } from "../core/assertNever";
import { resolveShapeStyle } from "../core/shapeStyle";
import type {
  FlyToOptions,
  GeoPosition,
  MapMarker,
  MapShape,
  Unsubscribe,
  ViewChangeListener,
  ViewState,
} from "../core/types";

export interface MapLibreEngineOptions {
  /**
   * MapLibre 6 ships its worker as a separate file. Bundlers move the library
   * into a chunk, so its default lookup (next to the module) fails.
   */
  readonly workerUrl: string;
  readonly tileUrl: string;
  readonly attribution: string;
}

const SHAPE_SOURCE_ID = "shapes";
const toCoord = (p: GeoPosition): [number, number] => [p.lng, p.lat];

/** 2D adapter: translates the neutral MapEngine contract to MapLibre GL JS. */
export class MapLibreMapEngine implements MapEngine {
  private root: HTMLElement | null = null;
  private map: MapLibreMap | null = null;
  private styleReady = false;
  private drawingEngine: DrawingEngine | null = null;

  private readonly markers = new Map<string, Marker>();
  private readonly features = new Map<string, Feature>();
  private syncQueued = false;

  constructor(private readonly options: MapLibreEngineOptions) {
    if (!getWorkerUrl()) {
      setWorkerUrl(new URL(options.workerUrl, window.location.href).href);
    }
  }

  mount(container: HTMLElement, initialView: ViewState): void {
    this.root = document.createElement("div");
    this.root.className = "engine-root";
    container.appendChild(this.root);

    this.map = new MapLibreMap({
      container: this.root,
      style: this.createStyle(),
      center: toCoord(initialView.center),
      zoom: initialView.zoom,
      bearing: initialView.bearing,
      pitch: initialView.pitch,
    });
    this.drawingEngine = new MapLibreDrawingEngine(this.map);
    this.map.on("error", (event) => console.error("[MapLibre]", event.error));
    // "style.load" fires once the style JSON is ready. Unlike "load" it does
    // not wait for basemap tiles, so shapes never depend on tile loading.
    this.map.once("style.load", () => this.setupShapeLayers());
  }

  get drawing(): DrawingEngine {
    if (!this.drawingEngine) throw new Error("MapLibreMapEngine is not mounted");
    return this.drawingEngine;
  }

  destroy(): void {
    this.drawingEngine?.disable();
    this.drawingEngine = null;
    this.clearMarkers();
    this.features.clear();
    this.map?.remove();
    this.root?.remove();
    this.map = null;
    this.root = null;
    this.styleReady = false;
  }

  // ---- viewport ----------------------------------------------------------

  getView(): ViewState {
    const map = this.requireMap();
    const center = map.getCenter();
    return {
      center: { lng: center.lng, lat: center.lat },
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
    };
  }

  setView(view: ViewState): void {
    this.requireMap().jumpTo(this.toCameraOptions(view));
  }

  flyTo(view: ViewState, options: FlyToOptions = {}): void {
    this.requireMap().flyTo({
      ...this.toCameraOptions(view),
      duration: options.durationMs ?? 2000,
    });
  }

  onViewChange(listener: ViewChangeListener): Unsubscribe {
    const map = this.requireMap();
    const handler = () => listener(this.getView());
    map.on("moveend", handler);
    return () => map.off("moveend", handler);
  }

  batch(work: () => void): void {
    work(); // shape updates are already coalesced per tick
  }

  // ---- markers -----------------------------------------------------------

  addMarker(marker: MapMarker): void {
    this.removeMarker(marker.id);

    const element = document.createElement("div");
    element.className = "marker-dot";
    element.style.background = marker.color ?? "#e53935";

    const instance = new Marker({ element }).setLngLat(toCoord(marker.position));
    if (marker.label) {
      instance.setPopup(new Popup({ offset: 12 }).setText(marker.label));
    }
    instance.addTo(this.requireMap());
    this.markers.set(marker.id, instance);
  }

  removeMarker(id: string): void {
    this.markers.get(id)?.remove();
    this.markers.delete(id);
  }

  clearMarkers(): void {
    this.markers.forEach((marker) => marker.remove());
    this.markers.clear();
  }

  // ---- shapes (one GeoJSON source, data-driven styling) -------------------

  addShape(shape: MapShape): void {
    this.features.set(shape.id, this.toFeature(shape));
    this.syncShapes();
  }

  removeShape(id: string): void {
    this.features.delete(id);
    this.syncShapes();
  }

  clearShapes(): void {
    this.features.clear();
    this.syncShapes();
  }

  private setupShapeLayers(): void {
    if (this.styleReady || !this.map) return; // idempotent
    const map = this.map;
    map.addSource(SHAPE_SOURCE_ID, {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "shapes-fill",
      type: "fill",
      source: SHAPE_SOURCE_ID,
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": ["get", "fillColor"], "fill-opacity": ["get", "fillOpacity"] },
    });
    // Draws both polylines and polygon outlines.
    map.addLayer({
      id: "shapes-line",
      type: "line",
      source: SHAPE_SOURCE_ID,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": ["get", "color"], "line-width": ["get", "width"] },
    });
    this.styleReady = true;
    this.flushShapes();
  }

  /** Coalesces any number of changes in one tick into a single setData call. */
  private syncShapes(): void {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      this.flushShapes();
    });
  }

  private flushShapes(): void {
    if (!this.styleReady || !this.map) return; // flushed again from setupShapeLayers
    const source = this.map.getSource<GeoJSONSource>(SHAPE_SOURCE_ID);
    source
      ?.setData({ type: "FeatureCollection", features: [...this.features.values()] })
      .catch((error: unknown) => console.error("[MapLibre] shape update failed", error));
  }

  private toFeature(input: MapShape): Feature {
    const shape = tessellate(input);
    const style = resolveShapeStyle(shape);
    const properties = { id: shape.id, ...style };

    switch (shape.kind) {
      case "polyline":
        return {
          type: "Feature",
          properties,
          geometry: { type: "LineString", coordinates: shape.positions.map(toCoord) },
        };
      case "polygon":
        return {
          type: "Feature",
          properties,
          geometry: {
            type: "Polygon",
            coordinates: [shape.outer, ...(shape.holes ?? [])].map((ring) =>
              closeRing(ring).map(toCoord),
            ),
          },
        };
      default:
        return assertNever(shape);
    }
  }

  // ---- helpers -----------------------------------------------------------

  private toCameraOptions(view: ViewState) {
    return {
      center: toCoord(view.center),
      zoom: view.zoom,
      bearing: view.bearing,
      pitch: view.pitch,
    };
  }

  private createStyle(): StyleSpecification {
    return {
      version: 8,
      sources: {
        base: {
          type: "raster",
          tiles: [this.options.tileUrl],
          tileSize: 256,
          attribution: this.options.attribution,
        },
      },
      layers: [{ id: "base", type: "raster", source: "base" }],
    };
  }

  private requireMap(): MapLibreMap {
    if (!this.map) throw new Error("MapLibreMapEngine is not mounted");
    return this.map;
  }
}
