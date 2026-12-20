import type { GeoPosition, MapMarker, MapShape } from "../core/types";
import type { SampleDataset } from "./SampleDataset";

const ISTANBUL: GeoPosition = { lng: 28.9784, lat: 41.0082 };
const ANKARA: GeoPosition = { lng: 32.8597, lat: 39.9334 };
const IZMIR: GeoPosition = { lng: 27.1428, lat: 38.4237 };

const markers: readonly MapMarker[] = [
  { id: "istanbul", label: "Istanbul", position: ISTANBUL },
  { id: "ankara", label: "Ankara", position: ANKARA, color: "#1e88e5" },
  { id: "izmir", label: "Izmir", position: IZMIR, color: "#43a047" },
];

const shapes: readonly MapShape[] = [
  {
    kind: "polyline",
    id: "route",
    color: "#e53935",
    width: 4,
    positions: [ISTANBUL, ANKARA, IZMIR],
  },
  {
    // Central Anatolia zone with a hole around Lake Tuz
    kind: "polygon",
    id: "central-anatolia-zone",
    color: "#43a047",
    fillOpacity: 0.25,
    outer: [
      { lng: 30.5, lat: 38.0 },
      { lng: 35.5, lat: 38.0 },
      { lng: 35.5, lat: 40.5 },
      { lng: 30.5, lat: 40.5 },
    ],
    holes: [
      [
        { lng: 32.9, lat: 38.4 },
        { lng: 34.0, lat: 38.4 },
        { lng: 34.0, lat: 39.0 },
        { lng: 32.9, lat: 39.0 },
      ],
    ],
  },
  {
    kind: "circle",
    id: "circle-sample",
    center: { lng: 28.8, lat: 37.6 },
    radiusMeters: 70_000,
    color: "#8e24aa",
  },
  {
    kind: "ellipse",
    id: "ellipse-sample",
    center: { lng: 36.5, lat: 41.2 },
    radiusXMeters: 130_000,
    radiusYMeters: 35_000,
    rotationDeg: -15,
    color: "#fb8c00",
  },
  {
    kind: "rectangle",
    id: "rectangle-sample",
    center: { lng: 41.0, lat: 39.2 },
    widthMeters: 180_000,
    heightMeters: 100_000,
    rotationDeg: 10,
    color: "#00897b",
  },
  {
    kind: "square",
    id: "square-sample",
    center: { lng: 38.5, lat: 37.2 },
    sideMeters: 90_000,
    rotationDeg: 20,
    color: "#3949ab",
  },
];

export const TURKEY_SAMPLES: SampleDataset = { name: "Turkey", markers, shapes };
