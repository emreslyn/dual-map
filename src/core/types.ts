export type MapMode = "2D" | "3D";

export interface GeoPosition {
  readonly lng: number;
  readonly lat: number;
}

/**
 * Engine-neutral camera description.
 * - zoom: web-mercator zoom level (MapLibre convention, 512px tiles)
 * - bearing: degrees clockwise from north
 * - pitch: tilt in degrees from straight down (0 = top-down)
 */
export interface ViewState {
  readonly center: GeoPosition;
  readonly zoom: number;
  readonly bearing: number;
  readonly pitch: number;
}

export interface MapMarker {
  readonly id: string;
  readonly position: GeoPosition;
  readonly label?: string;
  readonly color?: string;
}

export interface StrokeStyle {
  /** CSS color, e.g. "#1e88e5" */
  readonly color?: string;
  /** Stroke width in screen pixels */
  readonly width?: number;
}

export interface MapPolyline extends StrokeStyle {
  readonly kind: "polyline";
  readonly id: string;
  readonly positions: readonly GeoPosition[];
}

export interface FillStyle extends StrokeStyle {
  readonly fillColor?: string;
  /** 0..1 */
  readonly fillOpacity?: number;
}

export interface MapPolygon extends FillStyle {
  readonly kind: "polygon";
  readonly id: string;
  /** Outer ring; closing point is added automatically where needed */
  readonly outer: readonly GeoPosition[];
  /** Optional inner rings (holes) */
  readonly holes?: readonly (readonly GeoPosition[])[];
}

/** Parametric shapes: sizes are in meters, rotation is clockwise degrees. */
export interface MapCircle extends FillStyle {
  readonly kind: "circle";
  readonly id: string;
  readonly center: GeoPosition;
  readonly radiusMeters: number;
}

export interface MapEllipse extends FillStyle {
  readonly kind: "ellipse";
  readonly id: string;
  readonly center: GeoPosition;
  /** Semi-axis along east-west before rotation */
  readonly radiusXMeters: number;
  /** Semi-axis along north-south before rotation */
  readonly radiusYMeters: number;
  readonly rotationDeg?: number;
}

export interface MapRectangle extends FillStyle {
  readonly kind: "rectangle";
  readonly id: string;
  readonly center: GeoPosition;
  readonly widthMeters: number;
  readonly heightMeters: number;
  readonly rotationDeg?: number;
}

export interface MapSquare extends FillStyle {
  readonly kind: "square";
  readonly id: string;
  readonly center: GeoPosition;
  readonly sideMeters: number;
  readonly rotationDeg?: number;
}

/** Shapes every engine can draw directly. */
export type RenderableShape = MapPolyline | MapPolygon;

/** Shapes that are converted to polygons by core/geometry/tessellate. */
export type ParametricShape = MapCircle | MapEllipse | MapRectangle | MapSquare;

/** Discriminated union: add a new shape by adding a member here. */
export type MapShape = RenderableShape | ParametricShape;

/** Everything the editor and generators can create. */
export type GeometryKind = "point" | MapShape["kind"];

export interface GeoExtent {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface FlyToOptions {
  readonly durationMs?: number;
}

export type Unsubscribe = () => void;
export type ViewChangeListener = (view: ViewState) => void;
