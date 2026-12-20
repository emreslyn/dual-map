import type { MapMarker, MapShape } from "../core/types";

/** A named bundle of demo data. Add another dataset by exporting another constant. */
export interface SampleDataset {
  readonly name: string;
  readonly markers: readonly MapMarker[];
  readonly shapes: readonly MapShape[];
}

/** The slice of MapController the loader needs (keeps it easy to fake in tests). */
export interface SampleTarget {
  addMarker(marker: MapMarker): void;
  addShape(shape: MapShape): void;
  batch(work: () => void): void;
}

export function loadSampleDataset(target: SampleTarget, dataset: SampleDataset): void {
  target.batch(() => {
    dataset.markers.forEach((marker) => target.addMarker(marker));
    dataset.shapes.forEach((shape) => target.addShape(shape));
  });
}
