# Dual-mode map (Cesium 3D + MapLibre 2D)

Cesium 1.148.1, MapLibre GL JS 6.23.0, TypeScript, Vite.

    npm install
    npm run dev

Run `npm run build` to typecheck and produce a production build.

## Architecture
- `core/MapEngine.ts` - segregated interfaces (lifecycle, viewport, markers); the only abstraction the app uses.
- `core/MapController.ts` - facade; switches engines while preserving camera and markers.
- `core/MapEngineFactory.ts` - registry; add a mode with `register()` (open/closed).
- `core/ZoomHeightConverter.ts` - maps web-mercator zoom <-> Cesium camera distance.
- `engines/*` - adapters (Liskov-substitutable `MapEngine` implementations).
- `ui/*` - presentation only.
- `main.ts` - composition root, the only place concrete classes are wired.

Basemap is OpenStreetMap raster tiles (no Cesium Ion token needed). Respect the OSM tile usage policy for production.

## Shapes
`MapShape` is a discriminated union (`polyline` | `polygon`). Add shapes with `controller.addShape(...)`; they survive 2D/3D switches.
- MapLibre: all shapes live in one GeoJSON source with data-driven styling (fill + line layers).
- Cesium: ground-clamped polylines; polygons are a fill entity plus outline polylines per ring (holes supported).

## MapLibre 6 worker
MapLibre 6 loads its worker from a separate file. `vite.config.ts` copies `maplibre-gl-worker.mjs` to `/maplibreStatic/` and `MapLibreMapEngine` receives that URL via `workerUrl` (`setWorkerUrl`). Without this, GeoJSON shapes fail with "Worker failed to load" while DOM markers still work.

## Parametric shapes
`circle`, `ellipse`, `rectangle` and `square` are `MapShape` members defined by center + sizes in meters (+ clockwise `rotationDeg`). `core/geometry/tessellate.ts` converts them to polygons, so engines only ever draw polylines and polygons. Geometry uses a local tangent-plane approximation (fine up to a few hundred km).

## Drawing editor
- `core/drawing/DrawingEngine.ts` - the engine-specific part only: capture pointer input as geographic positions and suspend camera gestures. Implemented by `MapLibreDrawingEngine` (2D) and `CesiumDrawingEngine` (3D), exposed as `MapEngine.drawing`.
- `core/drawing/DrawingSession.ts` - engine-agnostic editor state (active tool, style, drawn features, previews). Depends on `DrawingHost` (implemented by `MapController`).
- `core/drawing/tools/*` - one class per tool (Strategy). Add a tool by adding a class and one descriptor in `tools/index.ts`.
- `ui/DrawingPanel.ts` - right-hand panel. Keys: Enter finishes, Esc cancels.

Drawn features live in the controller, so they survive 2D/3D switching. Mouse input only (no touch yet).

## Bulk add
`ui/BulkAddPanel.ts` (bottom of the editor): count, geometry type, **Add**, **Remove all**. It depends on the `GeometryGenerator` interface; `RandomGeometryGenerator` is the default (injectable random source, one builder per kind). Generated shapes are fully inside `TURKEY_EXTENT` (a bounding box, so some land in the sea or across the border). They are registered in `DrawingSession`, so they appear in the features list and can be deleted individually. `MapEngine.batch()` makes Cesium suspend entity events during bulk changes; MapLibre coalesces shape updates into one `setData` per tick.

## Sample data
Demo data lives in `src/samples/`: `SampleDataset` (interface + `loadSampleDataset`) and `turkeySamples.ts` (3 city markers, a route, and one of each shape, all inside `TURKEY_EXTENT`). `main.ts` just calls `loadSampleDataset(controller, TURKEY_SAMPLES)`. The default view is `TURKEY_VIEW`.
