import "./styles.css";

import {
  CESIUM_BASE_URL,
  DEFAULT_VIEW,
  MAPLIBRE_WORKER_URL,
  TURKEY_EXTENT,
  TURKEY_VIEW,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from "./config/defaults";
import { DrawingSession } from "./core/drawing/DrawingSession";
import { DEFAULT_TOOLS } from "./core/drawing/tools";
import { RandomGeometryGenerator } from "./core/generation/RandomGeometryGenerator";
import { MapController } from "./core/MapController";
import { MapEngineFactory } from "./core/MapEngineFactory";
import type { MapMode } from "./core/types";
import { loadSampleDataset } from "./samples/SampleDataset";
import { TURKEY_SAMPLES } from "./samples/turkeySamples";
import { BulkAddPanel } from "./ui/BulkAddPanel";
import { DrawingPanel } from "./ui/DrawingPanel";
import { ModeToggle } from "./ui/ModeToggle";
import { StatusBar } from "./ui/StatusBar";

function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id} element`);
  return element;
}

/** Composition root: the only place that knows concrete classes. */
async function bootstrap(): Promise<void> {
  const tiles = { tileUrl: OSM_TILE_URL, attribution: OSM_ATTRIBUTION };

  const factory = new MapEngineFactory()
    .register("2D", async () => {
      const { MapLibreMapEngine } = await import("./engines/MapLibreMapEngine");
      return new MapLibreMapEngine({ ...tiles, workerUrl: MAPLIBRE_WORKER_URL });
    })
    .register("3D", async () => {
      const { CesiumMapEngine } = await import("./engines/CesiumMapEngine");
      return new CesiumMapEngine({ ...tiles, baseUrl: CESIUM_BASE_URL });
    });

  const controller = new MapController(byId("map"), factory, DEFAULT_VIEW);
  const statusBar = new StatusBar(byId("status"));
  const modes: readonly MapMode[] = ["2D", "3D"];
  const toggle = new ModeToggle(byId("toolbar"), modes, (mode) => controller.setMode(mode));

  loadSampleDataset(controller, TURKEY_SAMPLES);
  controller.onViewChange((view) => statusBar.render(controller.currentMode, view));

  const session = new DrawingSession(controller, DEFAULT_TOOLS);
  new DrawingPanel(byId("drawing-tools"), session);
  new BulkAddPanel(byId("bulk-add"), {
    session,
    generator: new RandomGeometryGenerator(),
    extent: TURKEY_EXTENT,
    extentLabel: "Turkey",
    defaultCount: 20,
    maxCount: 100000,
    onAdded: () => controller.flyTo(TURKEY_VIEW),
  });

  await controller.setMode("2D");
  toggle.setActive("2D");
}

void bootstrap();
