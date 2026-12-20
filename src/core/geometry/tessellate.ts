import { assertNever } from "../assertNever";
import type {
  FillStyle,
  GeoPosition,
  MapPolygon,
  MapShape,
  RenderableShape,
} from "../types";
import { offsetPosition } from "./geodesy";

type Local = readonly [east: number, north: number];

const SEGMENTS = 72;

/** Places local (east, north) points around a center, rotated clockwise. */
function place(center: GeoPosition, points: readonly Local[], rotationDeg = 0): GeoPosition[] {
  const t = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return points.map(([x, y]) => offsetPosition(center, x * cos + y * sin, -x * sin + y * cos));
}

function ellipsePoints(rx: number, ry: number): Local[] {
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const angle = (2 * Math.PI * i) / SEGMENTS;
    return [rx * Math.cos(angle), ry * Math.sin(angle)] as const;
  });
}

function boxPoints(width: number, height: number): Local[] {
  const hw = width / 2;
  const hh = height / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
}

function toPolygon(source: FillStyle & { id: string }, outer: GeoPosition[]): MapPolygon {
  return {
    kind: "polygon",
    id: source.id,
    outer,
    color: source.color,
    width: source.width,
    fillColor: source.fillColor,
    fillOpacity: source.fillOpacity,
  };
}

/**
 * Converts any shape to something engines can draw directly.
 * Engines stay unaware of circles, ellipses, etc.
 */
export function tessellate(shape: MapShape): RenderableShape {
  switch (shape.kind) {
    case "polyline":
    case "polygon":
      return shape;
    case "circle":
      return toPolygon(shape, place(shape.center, ellipsePoints(shape.radiusMeters, shape.radiusMeters)));
    case "ellipse":
      return toPolygon(
        shape,
        place(shape.center, ellipsePoints(shape.radiusXMeters, shape.radiusYMeters), shape.rotationDeg),
      );
    case "rectangle":
      return toPolygon(
        shape,
        place(shape.center, boxPoints(shape.widthMeters, shape.heightMeters), shape.rotationDeg),
      );
    case "square":
      return toPolygon(
        shape,
        place(shape.center, boxPoints(shape.sideMeters, shape.sideMeters), shape.rotationDeg),
      );
    default:
      return assertNever(shape);
  }
}
