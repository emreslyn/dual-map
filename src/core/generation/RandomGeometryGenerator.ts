import { offsetPosition } from "../geometry/geodesy";
import type { GeoExtent, GeometryKind, GeoPosition } from "../types";
import type { GeneratedGeometry, GeometryGenerator } from "./GeometryGenerator";

const KM = 1000;

interface Context {
  readonly extent: GeoExtent;
  between(min: number, max: number): number;
  integer(min: number, max: number): number;
  /** Random position; `marginKm` keeps it that far from the extent edges. */
  position(marginKm?: number): GeoPosition;
  contains(position: GeoPosition): boolean;
}

type Builder = (ctx: Context) => GeneratedGeometry;

/** Largest shape reach from its center (km); centers are inset by this much. */
const SHAPE_MARGIN_KM = 90;
const KM_PER_DEGREE = 111.2;

const offsetBy = (origin: GeoPosition, distance: number, bearingDeg: number): GeoPosition => {
  const rad = (bearingDeg * Math.PI) / 180;
  return offsetPosition(origin, distance * Math.sin(rad), distance * Math.cos(rad));
};

/** One builder per kind. The Record type makes adding a new kind a compile error until handled. */
const BUILDERS: Record<GeometryKind, Builder> = {
  point: (ctx) => ({ type: "point", position: ctx.position() }),


  polyline: (ctx) => {
    const positions = [ctx.position(SHAPE_MARGIN_KM)];
    let heading = ctx.between(0, 360);
    for (let i = ctx.integer(3, 6); i > 0; i--) {
      heading += ctx.between(-60, 60);
      const from = positions[positions.length - 1];
      const distance = ctx.between(30, 80) * KM;
      let next = offsetBy(from, distance, heading);
      if (!ctx.contains(next)) {
        heading += 180; // turn around instead of leaving the extent
        next = offsetBy(from, distance, heading);
      }
      positions.push(next);
    }
    return { type: "shape", draft: { kind: "polyline", positions } };
  },

  polygon: (ctx) => {
    const center = ctx.position(SHAPE_MARGIN_KM);
    const sides = ctx.integer(5, 8);
    const slice = 360 / sides;
    // Increasing angles around the center keep the polygon simple (no self-intersection).
    const outer = Array.from({ length: sides }, (_, i) =>
      offsetBy(center, ctx.between(15, 50) * KM, i * slice + ctx.between(0, slice * 0.6)),
    );
    return { type: "shape", draft: { kind: "polygon", outer } };
  },

  circle: (ctx) => ({
    type: "shape",
    draft: { kind: "circle", center: ctx.position(SHAPE_MARGIN_KM), radiusMeters: ctx.between(10, 60) * KM },
  }),

  ellipse: (ctx) => ({
    type: "shape",
    draft: {
      kind: "ellipse",
      center: ctx.position(SHAPE_MARGIN_KM),
      radiusXMeters: ctx.between(20, 70) * KM,
      radiusYMeters: ctx.between(10, 40) * KM,
      rotationDeg: ctx.between(0, 180),
    },
  }),

  rectangle: (ctx) => ({
    type: "shape",
    draft: {
      kind: "rectangle",
      center: ctx.position(SHAPE_MARGIN_KM),
      widthMeters: ctx.between(20, 100) * KM,
      heightMeters: ctx.between(20, 80) * KM,
      rotationDeg: ctx.between(0, 180),
    },
  }),

  square: (ctx) => ({
    type: "shape",
    draft: {
      kind: "square",
      center: ctx.position(SHAPE_MARGIN_KM),
      sideMeters: ctx.between(20, 80) * KM,
      rotationDeg: ctx.between(0, 90),
    },
  }),
};

export class RandomGeometryGenerator implements GeometryGenerator {
  /** @param random source of numbers in [0, 1); injectable for deterministic tests */
  constructor(private readonly random: () => number = Math.random) {}

  generate(kind: GeometryKind, count: number, extent: GeoExtent): GeneratedGeometry[] {
    const context = this.createContext(extent);
    const build = BUILDERS[kind];
    return Array.from({ length: count }, () => build(context));
  }

  private createContext(extent: GeoExtent): Context {
    const between = (min: number, max: number) => min + this.random() * (max - min);
    return {
      extent,
      between,
      integer: (min, max) => Math.floor(between(min, max + 1)),
      position: (marginKm = 0) => {
        const latPad = marginKm / KM_PER_DEGREE;
        const widestLat = Math.max(Math.abs(extent.south), Math.abs(extent.north));
        const lngPad = marginKm / (KM_PER_DEGREE * Math.cos((widestLat * Math.PI) / 180));
        return {
          lng: between(extent.west + lngPad, extent.east - lngPad),
          lat: between(extent.south + latPad, extent.north - latPad),
        };
      },
      contains: (p) =>
        p.lng >= extent.west && p.lng <= extent.east && p.lat >= extent.south && p.lat <= extent.north,
    };
  }
}
