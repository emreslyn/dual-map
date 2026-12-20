# One Map API, Two Engines: A Performance-First 2D/3D Web GIS in TypeScript

*MapLibre GL JS 6.23 for the flat map, CesiumJS 1.148 for the globe, one TypeScript codebase, and an architecture that doubles as a performance strategy.*

## Why build this

Most web GIS products eventually need two views of the same data. A flat 2D map is fast, familiar and great for editing. A 3D globe is better for context, terrain and presentation. The usual result is two applications, or one application with `if (mode === '3D')` scattered through it.

This project takes a different route: a single TypeScript app where the map engine is a plug-in. The user flips a 2D/3D switch and keeps the same camera, markers, shapes and drawing tools. Underneath, MapLibre renders the 2D view and Cesium renders the 3D view.

The main goal, though, is performance. Not as a late optimisation pass, but as a constraint that shaped the structure from the first commit. I cared about five things:

- **Startup weight:** users who stay in 2D should never download a 4 MB globe engine.
- **Feature throughput:** adding hundreds of shapes should not freeze the page.
- **Interaction cost:** drawing with a live preview must stay responsive.
- **Switch cost:** changing engines should be quick and must not leak GPU resources.
- **Honest limits:** knowing where the design stops scaling, and what to do then.

The stack is Vite, strict TypeScript, Cesium 1.148.1 and MapLibre GL JS 6.23.0, with OpenStreetMap raster tiles so no Cesium Ion token is needed.

## What it does

- Switches between 2D and 3D at runtime while preserving camera position, bearing, tilt, markers and shapes.
- Renders points, polylines, polygons with holes, and parametric circles, ellipses, rectangles and squares.
- Includes a drawing editor (point, line, polygon, circle, ellipse, rectangle, square) that works identically in both modes, with style controls and a feature list.
- Includes a bulk generator that adds N random features of a chosen type inside an extent (a Turkey bounding box in the demo). It doubles as a stress-test tool.

## Architecture at a glance

The single most important rule: **the core never imports Cesium or MapLibre.** Dependencies point inward, and the two engines are adapters at the edge.

- **Composition root** (`main.ts`): the only place that knows concrete classes. It wires everything together.
- **UI** (`ModeToggle`, `StatusBar`, `DrawingPanel`, `BulkAddPanel`): presentation only. No map knowledge.
- **Application core** (`MapController`, `DrawingSession`, `MapEngineFactory`, generators, sample loader): the use cases. Depends only on interfaces.
- **Ports** (`MapEngine` and its sub-interfaces, `DrawingEngine`, `DrawingHost`, `GeometryGenerator`): small, focused contracts.
- **Geometry** (`geodesy`, `tessellate`, `ZoomHeightConverter`): pure functions with no DOM and no engine.
- **Adapters** (`MapLibreMapEngine`, `CesiumMapEngine`, `MapLibreDrawingEngine`, `CesiumDrawingEngine`): the only files that touch the two libraries.

*Diagram: Dependencies point inward: the core knows interfaces, never Cesium or MapLibre (layered architecture · 6 layers, 4 adapters)*

Figure 1. Layered architecture. Arrows show source-code dependencies and all of them point toward the ports.

The engine contract is deliberately split into small interfaces, so a client depends only on what it uses:

```ts
export interface MapEngine
  extends MapLifecycle, MapViewport, MapMarkerLayer,
          MapShapeLayer, MapBatching, MapDrawingSupport {}
```

Everything engine-specific about drawing lives behind one more interface. It does only two things: turn pointer input into longitude/latitude, and suspend the camera gestures that would fight with drawing.

```ts
export interface DrawingEngine {
  readonly isEnabled: boolean;
  enable(handler: DrawingInputHandler): void;
  disable(): void;
}
```

The composition root registers engines lazily. Nothing from Cesium is loaded until somebody asks for 3D:

```ts
const factory = new MapEngineFactory()
  .register('2D', async () => {
    const { MapLibreMapEngine } = await import('./engines/MapLibreMapEngine');
    return new MapLibreMapEngine({ ...tiles, workerUrl: MAPLIBRE_WORKER_URL });
  })
  .register('3D', async () => {
    const { CesiumMapEngine } = await import('./engines/CesiumMapEngine');
    return new CesiumMapEngine({ ...tiles, baseUrl: CESIUM_BASE_URL });
  });
```

## Design patterns used

- **Adapter:** `MapLibreMapEngine` and `CesiumMapEngine` translate one neutral contract into two very different APIs (a style-spec/GeoJSON world and an entity/camera world). The same goes for the two `DrawingEngine` implementations.
- **Factory with a registry:** `MapEngineFactory.register(mode, creator)` lets you add a mode or engine without touching existing code. Creators are async so heavy libraries can be lazy-loaded.
- **Facade:** `MapController` is the one object the UI talks to. It owns the active engine, hides switching, and remembers markers, shapes and the last camera.
- **Strategy:** every drawing tool is a strategy for turning pointer events into geometry. The random generator has one builder per geometry kind, held in a `Record<GeometryKind, Builder>` so a new kind will not compile until it is handled.
- **Template Method:** `VertexTool` (click per vertex) and `DragShapeTool` (press, drag, release) fix the interaction skeleton. Concrete tools such as `CircleTool` or `PolygonTool` only supply `build()`. `BaseDrawingTool` provides no-op defaults so a tool implements only the events it cares about.
- **Observer:** `onViewChange`, `onEngineChange` and the session’s `onChange` decouple producers from consumers (status bar, panels, tool rebinding).
- **Dependency inversion and injection:** `DrawingSession` depends on `DrawingHost`, which `MapController` happens to satisfy. `BulkAddPanel` depends on `GeometryGenerator`. The random source is injectable, so tests are deterministic.
- **Discriminated union with exhaustiveness checking:** `MapShape` is a union keyed by `kind`. Every `switch` ends in `assertNever`, so adding a shape type produces compile errors at every place that must handle it.
- **Tessellation as an anti-corruption step:** circles, ellipses, rectangles and squares are converted to polygons in the core. Engines only ever draw two primitives: polylines and polygons.
- **Lazy loading:** dynamic `import()` per engine, so each engine is its own chunk.

How this maps to SOLID:

- **S:** tools build geometry; the session adds ids and styles; engines render; the panel only draws DOM.
- **O:** new tools, shapes, generators and engines are additions, not edits.
- **L:** both engines are substitutable behind `MapEngine`, and the controller never branches on which one is active.
- **I:** `MapLifecycle`, `MapViewport`, `MapMarkerLayer`, `MapShapeLayer`, `MapBatching`, `DrawingEngine` and `DrawingSink` are each small.
- **D:** the core owns the interfaces; the adapters implement them.

## Data flow

### Shapes: from three producers to two renderers

Geometry reaches the map from three places: the sample loader, the drawing tools, and the bulk generator. They all produce pure geometry, with no id and no style. The `DrawingSession` (or the sample loader) completes it, `MapController` stores it, and the active engine renders it.

The controller’s maps of markers and shapes are the source of truth, not the engines. Engines are disposable views of that state. That is what makes a mode switch a replay instead of a migration.

*Diagram: Every shape is tessellated once in the core, then drawn as two primitives (data flow for shapes · 3 producers, 2 renderers)*

Figure 2. Data flow for shapes. Parametric shapes are tessellated once, in the core, before any engine sees them.

### Pointer input: from the screen to a committed feature

A pointer event enters through the adapter that owns the canvas. MapLibre events carry a `lngLat`. Cesium events carry a pixel that is picked against the ellipsoid. Either way the tool receives plain longitude/latitude and never knows which engine produced it. Tools talk back through a tiny `DrawingSink` with three methods: `preview`, `commitShape` and `commitPoint`.

*Diagram: Engine-specific code ends at the first row; everything after it is shared (data flow for drawing input · 2 engines, 1 shared path)*

Figure 3. Data flow for drawing input. Engine-specific code ends at the first box; everything after it is shared.

### View state

When the camera stops moving, the engine reports a neutral `ViewState` (center, zoom, bearing, pitch). The controller stores it and notifies listeners such as the status bar. The stored state is also the initial camera of the next engine. Cesium has no zoom level, so `ZoomHeightConverter` converts between web-mercator zoom and camera distance using the field of view and viewport height.

## Control flow

### Switching 2D and 3D

*Diagram: The new engine is ready before the old one is destroyed (control flow of a mode switch · 8 steps, 1 decision)*

Figure 4. Control flow of a mode switch.

Two details matter. First, switches are serialised on a promise chain, so rapid clicks cannot interleave one engine’s teardown with another’s creation. Second, the new engine is created (and its chunk downloaded) before the old one is destroyed, so the user keeps a working map while the other engine loads.

### Drawing tools

*Diagram: Click tools collect vertices; drag tools commit on release (interaction state machines · 2 lanes)*

Figure 5. Interaction state machines for click tools and drag tools.

Click tools (line, polygon) collect vertices and show a rubber-band preview. A double-click fires two clicks first, so the tool drops the duplicate vertex before finishing. Enter finishes and Escape cancels. Drag tools (circle, ellipse, rectangle, square) anchor on press, preview on move, and commit on release. A drag shorter than one metre is treated as an accidental click and discarded.

### Bulk add

1. The count is clamped to 1 to 500 and written back to the input.
2. The generator builds N geometries, all inside the extent, using one builder per kind.
3. The session opens a single host batch, adds every feature, and emits one change event.
4. The map flies to the extent.

Remove all follows the same shape: one batch, one change event.

## Performance: the main goal

### 1. Startup weight

Because each engine is its own chunk, the entry bundle stays tiny. These are the production build sizes of the current version:

- Entry chunk: 19.5 kB (6.6 kB gzipped)
- MapLibre chunk: 1,021.7 kB (273.5 kB gzipped)
- Cesium chunk: 4,268.0 kB (1,147.7 kB gzipped)

A user who never switches to 3D never downloads the Cesium chunk. Cesium’s static assets (Workers, Assets, Widgets, ThirdParty) are copied as plain files and fetched by Cesium only when needed.

### 2. Constant layer count in 2D

The naive way to draw N shapes in MapLibre is one source and one layer per shape. Style mutations then grow with N. Here, all shapes live in **one GeoJSON source with two layers** (a fill layer and a line layer). Colors and widths come from feature properties through data-driven expressions, so the layer count stays at two no matter how many shapes exist. The line layer draws polylines and polygon outlines alike.

### 3. Tessellate once, cache, coalesce

My first version of the MapLibre engine stored raw shapes and rebuilt the whole FeatureCollection on every change. Adding N shapes therefore tessellated about N squared over 2 shapes and posted a growing payload to the worker each time. The fix has two parts:

- Convert each shape to a GeoJSON feature **once**, when it is added, and cache it.
- Coalesce updates: any number of add/remove calls in the same tick schedule a single flush.

```ts
private syncShapes(): void {
  if (this.syncQueued) return;
  this.syncQueued = true;
  queueMicrotask(() => {
    this.syncQueued = false;
    this.flushShapes(); // one setData for the whole tick
  });
}
```

I measured the JavaScript side of this with a Node script: 72-vertex circles generated by the same generator, tessellated, converted to features, and cloned with `structuredClone` as a stand-in for the `postMessage` to MapLibre’s worker.

- 100 shapes: re-tessellate and send everything on each add 145.8 ms; cached but flushed on each add 99.0 ms; cached with one flush 2.8 ms.
- 500 shapes: 4,939.9 ms; 2,990.4 ms; **16.3 ms**.

These numbers cover only JavaScript work, measured in Node 22 inside a container. They exclude worker-side parsing, tile building and GPU rendering, so treat them as a measure of the strategy, not as frame times in your browser. The shape of the result is the point: the naive approach is quadratic, while cache plus coalescing is linear.

A payload of 500 circles is 36,500 vertices, about 1.4 MiB of GeoJSON, and it is still re-sent in full on each flush. That is fine at hundreds of shapes. At tens of thousands you would want incremental updates (see next steps).

### 4. Batching in Cesium

Cesium has no worker round-trip to coalesce, but every entity add normally raises change events. `MapBatching.batch()` wraps bulk work in `entities.suspendEvents()` and `resumeEvents()` in a `try/finally`, so the visualisers update once at the end. The controller exposes the same method and falls back to just running the work when no engine is mounted.

Entity ids are namespaced (`marker:` and `shape:`), and the engine tracks which ids it owns. Removal is by id, never `entities.removeAll()`, which would also wipe shapes when clearing markers.

### 5. Honest trade-offs in 3D rendering

- Polylines are **ground-clamped** for visual correctness on the globe. Clamped polylines are typically costlier than plain ones, which is one reason the demo caps bulk adds at 500.
- Cesium cannot draw outlines on ground-clamped polygons, so a polygon becomes one fill entity plus one outline polyline per ring (holes included). That is more entities per shape, and it is a conscious trade.
- Drawing input is picked with `camera.pickEllipsoid`, which is cheap and needs no scene pick. The cost is that it ignores terrain. If you add terrain, picking needs `globe.pick`, which is heavier.

### 6. Interaction cost while drawing

The live preview is one shape with a fixed id that is replaced on each move, rather than a growing set of temporary objects. Camera gestures (pan, rotate, tilt) are suspended while a tool is active, so the map is not re-rendering camera motion that the user did not intend. Scroll zoom stays on.

One limitation: microtask coalescing merges updates inside a tick, but every mouse-move event is still its own tick. A `requestAnimationFrame` throttle for previews is an easy next win.

### 7. Switching without leaking

Browsers limit the number of live WebGL contexts per page (Chrome starts discarding the oldest around 16). Each engine therefore has a strict `destroy()`: it disables drawing, clears markers and releases `map.remove()` or `viewer.destroy()`. Since state lives in the controller, nothing is lost by destroying an engine, and replaying markers and shapes into the new one happens inside a single batch.

### 8. Where it will not scale yet

- **Markers in 2D** are DOM elements. Hundreds are fine, thousands are not. The next step is a circle or symbol layer in the same GeoJSON source.
- **A full-collection `setData`** on each flush is linear in the total feature count, not in the number of changes.
- **Cesium entities** are convenient but heavy at scale. Beyond a few thousand shapes the Primitive API with geometry instances is the tool.

## Gotchas worth knowing

- **MapLibre 6 loads its worker from a separate file.** Once Vite bundles the library into a chunk, the default lookup next to the module fails with *Worker failed to load*. Raster tiles and DOM markers keep working, because they do not need that worker, while GeoJSON shapes silently disappear. The fix is to copy `maplibre-gl-worker.mjs` as a static file and call `setWorkerUrl`. Do not use Vite’s `?url` import in dev: it rewrites the file and injects the HMR client.
- **Wait for `style.load`, not `load`.** The `load` event waits for basemap tiles. Setting up shape layers there ties your shapes to tile loading.
- **Cesium and MapLibre disagree about pitch.** MapLibre pitch is the tilt from straight down; Cesium pitch is negative 90 degrees when looking straight down. The mapping is `pitch - 90`.
- **Cesium’s default double-click tracks an entity.** It fights with finishing a polygon, so the drawing engine removes that input action.
- **Equirectangular geometry is local.** Circle and rectangle sizes use a local tangent-plane approximation, which is accurate for shapes up to a few hundred kilometres.

## What I would do next

1. Enable Cesium’s request-render mode so the globe only redraws when something changes.
2. Throttle drawing previews with `requestAnimationFrame`.
3. Look at incremental GeoJSON updates in MapLibre instead of re-sending the whole collection.
4. Move 2D markers into a symbol or circle layer.
5. Use Cesium primitives for large static datasets.
6. Move tessellation into a Web Worker once shape counts reach the tens of thousands.
7. Add editing (vertex move, resize) as one more tool behind the same `DrawingEngine`.

## Closing thoughts

The performance wins in this project did not come from clever tricks. They came from structure: engines that load only when needed, a core that converts every shape to two primitives once, a single place where updates are batched, and state that lives outside the renderers so they can be thrown away cheaply. The same structure is what makes the code easy to extend, which is the quiet benefit of treating SOLID principles as constraints rather than slogans.

*Github:*&#32;
