import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  Entity,
  Color,
  PolygonHierarchy,
  BoundingSphere,
  HeadingPitchRange,
  ImageryLayer,
  LabelStyle,
  Math as CesiumMath,
  Matrix4,
  PerspectiveFrustum,
  UrlTemplateImageryProvider,
  VerticalOrigin,
  Viewer,
} from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";

import type { DrawingEngine } from "../core/drawing/DrawingEngine";
import type { MapEngine } from "../core/MapEngine";
import { tessellate } from "../core/geometry/tessellate";
import { CesiumDrawingEngine } from "./CesiumDrawingEngine";
import { assertNever } from "../core/assertNever";
import { closeRing } from "../core/ring";
import { resolveShapeStyle } from "../core/shapeStyle";
import { ZoomHeightConverter } from "../core/ZoomHeightConverter";
import type {
  FlyToOptions,
  GeoPosition,
  MapMarker,
  MapShape,
  Unsubscribe,
  ViewChangeListener,
  ViewState,
} from "../core/types";

declare global {
  interface Window {
    CESIUM_BASE_URL?: string;
  }
}

export interface CesiumEngineOptions {
  readonly baseUrl: string;
  readonly tileUrl: string;
  readonly attribution: string;
}

/** 3D adapter: translates the neutral MapEngine contract to CesiumJS. */
export class CesiumMapEngine implements MapEngine {
  private root: HTMLElement | null = null;
  private viewer: Viewer | null = null;
  private converter: ZoomHeightConverter | null = null;
  private drawingEngine: DrawingEngine | null = null;

  // Entity ids are namespaced so markers and shapes can never collide, and
  // we remove only what we own (never entities.removeAll()).
  private readonly markerEntityIds = new Map<string, string>();
  private readonly shapeEntityIds = new Map<string, string[]>();

  constructor(private readonly options: CesiumEngineOptions) {
    window.CESIUM_BASE_URL = options.baseUrl;
  }

  mount(container: HTMLElement, initialView: ViewState): void {
    this.root = document.createElement("div");
    this.root.className = "engine-root";
    container.appendChild(this.root);

    this.viewer = this.createViewer(this.root);
    this.drawingEngine = new CesiumDrawingEngine(this.viewer);
    this.converter = new ZoomHeightConverter(this.readVerticalFov(this.viewer));
    this.setView(initialView);
  }

  get drawing(): DrawingEngine {
    if (!this.drawingEngine) throw new Error("CesiumMapEngine is not mounted");
    return this.drawingEngine;
  }

  destroy(): void {
    this.drawingEngine?.disable();
    this.drawingEngine = null;
    this.markerEntityIds.clear();
    this.shapeEntityIds.clear();
    this.viewer?.destroy();
    this.root?.remove();
    this.viewer = null;
    this.root = null;
    this.converter = null;
  }

  getView(): ViewState {
    const { camera, scene, canvas } = this.requireViewer();
    const viewportHeight = canvas.clientHeight;

    const groundPoint = camera.pickEllipsoid(
      new Cartesian2(canvas.clientWidth / 2, viewportHeight / 2),
      scene.globe.ellipsoid,
    );
    const target = groundPoint ?? Cartesian3.fromRadians(
      camera.positionCartographic.longitude,
      camera.positionCartographic.latitude,
    );
    const geo = Cartographic.fromCartesian(target);
    const lat = CesiumMath.toDegrees(geo.latitude);
    const distance = Cartesian3.distance(camera.positionWC, target);

    return {
      center: { lng: CesiumMath.toDegrees(geo.longitude), lat },
      zoom: this.requireConverter().distanceToZoom(distance, lat, viewportHeight),
      bearing: (CesiumMath.toDegrees(camera.heading) + 360) % 360,
      pitch: CesiumMath.toDegrees(camera.pitch) + 90,
    };
  }

  setView(view: ViewState): void {
    const { camera } = this.requireViewer();
    camera.lookAt(this.toTarget(view), this.toOffset(view));
    camera.lookAtTransform(Matrix4.IDENTITY);
  }

  flyTo(view: ViewState, options: FlyToOptions = {}): void {
    this.requireViewer().camera.flyToBoundingSphere(
      new BoundingSphere(this.toTarget(view), 0),
      {
        offset: this.toOffset(view),
        duration: (options.durationMs ?? 2000) / 1000,
      },
    );
  }

  onViewChange(listener: ViewChangeListener): Unsubscribe {
    return this.requireViewer().camera.moveEnd.addEventListener(() => listener(this.getView()));
  }

  batch(work: () => void): void {
    const { entities } = this.requireViewer();
    entities.suspendEvents();
    try {
      work();
    } finally {
      entities.resumeEvents();
    }
  }

  addMarker(marker: MapMarker): void {
    this.removeMarker(marker.id);
    const entityId = `marker:${marker.id}`;
    this.requireViewer().entities.add({
      id: entityId,
      position: Cartesian3.fromDegrees(marker.position.lng, marker.position.lat),
      point: {
        pixelSize: 12,
        color: Color.fromCssColorString(marker.color ?? "#e53935"),
        outlineColor: Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: marker.label
        ? {
            text: marker.label,
            font: "13px sans-serif",
            style: LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 3,
            verticalOrigin: VerticalOrigin.BOTTOM,
            pixelOffset: new Cartesian2(0, -14),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          }
        : undefined,
    });
    this.markerEntityIds.set(marker.id, entityId);
  }

  removeMarker(id: string): void {
    const entityId = this.markerEntityIds.get(id);
    if (entityId) this.requireViewer().entities.removeById(entityId);
    this.markerEntityIds.delete(id);
  }

  clearMarkers(): void {
    [...this.markerEntityIds.keys()].forEach((id) => this.removeMarker(id));
  }

  addShape(shape: MapShape): void {
    this.removeShape(shape.id);
    const { entities } = this.requireViewer();
    const options = this.buildShapeEntities(shape);
    options.forEach((entity) => entities.add(entity));
    this.shapeEntityIds.set(shape.id, options.map((entity) => entity.id as string));
  }

  removeShape(id: string): void {
    const { entities } = this.requireViewer();
    this.shapeEntityIds.get(id)?.forEach((entityId) => entities.removeById(entityId));
    this.shapeEntityIds.delete(id);
  }

  clearShapes(): void {
    [...this.shapeEntityIds.keys()].forEach((id) => this.removeShape(id));
  }

  /**
   * A polygon becomes a fill entity plus one outline polyline per ring:
   * Cesium cannot draw outlines on ground-clamped polygons.
   */
  private buildShapeEntities(input: MapShape): Entity.ConstructorOptions[] {
    const shape = tessellate(input);
    const style = resolveShapeStyle(shape);
    const stroke = Color.fromCssColorString(style.color);
    const line = (id: string, ring: readonly GeoPosition[]): Entity.ConstructorOptions => ({
      id,
      polyline: {
        positions: this.toCartesians(ring),
        width: style.width,
        material: stroke,
        clampToGround: true,
      },
    });

    switch (shape.kind) {
      case "polyline":
        return [line(`shape:${shape.id}:0`, shape.positions)];
      case "polygon": {
        const rings = [shape.outer, ...(shape.holes ?? [])];
        const hierarchy = new PolygonHierarchy(
          this.toCartesians(shape.outer),
          (shape.holes ?? []).map((hole) => new PolygonHierarchy(this.toCartesians(hole))),
        );
        const fill: Entity.ConstructorOptions = {
          id: `shape:${shape.id}:fill`,
          polygon: {
            hierarchy,
            material: Color.fromCssColorString(style.fillColor).withAlpha(style.fillOpacity),
          },
        };
        const outlines = rings.map((ring, i) => line(`shape:${shape.id}:${i}`, closeRing(ring)));
        return [fill, ...outlines];
      }
      default:
        return assertNever(shape);
    }
  }

  private toCartesians(ring: readonly GeoPosition[]): Cartesian3[] {
    return Cartesian3.fromDegreesArray(ring.flatMap((p) => [p.lng, p.lat]));
  }

  private createViewer(container: HTMLElement): Viewer {
    const imagery = new UrlTemplateImageryProvider({
      url: this.options.tileUrl,
      credit: this.options.attribution,
      maximumLevel: 19,
    });

    return new Viewer(container, {
      baseLayer: new ImageryLayer(imagery),
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      animation: false,
      timeline: false,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
    });
  }

  private readVerticalFov(viewer: Viewer): number {
    const { frustum } = viewer.camera;
    if (frustum instanceof PerspectiveFrustum && frustum.fovy !== undefined) {
      return frustum.fovy;
    }
    return CesiumMath.toRadians(60); // Cesium's default
  }

  private toTarget(view: ViewState): Cartesian3 {
    return Cartesian3.fromDegrees(view.center.lng, view.center.lat);
  }

  private toOffset(view: ViewState): HeadingPitchRange {
    const { canvas } = this.requireViewer();
    const range = this.requireConverter().zoomToDistance(view.zoom, view.center.lat, canvas.clientHeight);
    return new HeadingPitchRange(
      CesiumMath.toRadians(view.bearing),
      CesiumMath.toRadians(view.pitch - 90),
      range,
    );
  }

  private requireViewer(): Viewer {
    if (!this.viewer) throw new Error("CesiumMapEngine is not mounted");
    return this.viewer;
  }

  private requireConverter(): ZoomHeightConverter {
    if (!this.converter) throw new Error("CesiumMapEngine is not mounted");
    return this.converter;
  }
}
