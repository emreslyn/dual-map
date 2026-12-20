import type { DrawingEngine } from "./drawing/DrawingEngine";
import type { MapEngine } from "./MapEngine";
import type { MapEngineFactory } from "./MapEngineFactory";
import type {
  FlyToOptions,
  MapMarker,
  MapMode,
  MapShape,
  Unsubscribe,
  ViewChangeListener,
  ViewState,
} from "./types";

/**
 * Application-level façade. Owns the active engine and keeps view state and
 * markers across mode switches. Depends only on abstractions.
 */
export class MapController {
  private engine: MapEngine | null = null;
  private mode: MapMode | null = null;
  private lastView: ViewState;
  private detachEngineListener: Unsubscribe | null = null;
  private switching: Promise<void> = Promise.resolve();

  private readonly markers = new Map<string, MapMarker>();
  private readonly shapes = new Map<string, MapShape>();
  private readonly listeners = new Set<ViewChangeListener>();
  private readonly engineListeners = new Set<() => void>();

  constructor(
    private readonly container: HTMLElement,
    private readonly factory: MapEngineFactory,
    initialView: ViewState,
  ) {
    this.lastView = initialView;
  }

  get currentMode(): MapMode | null {
    return this.mode;
  }

  /** Groups many add/remove calls so the engine updates once. */
  batch(work: () => void): void {
    if (this.engine) this.engine.batch(work);
    else work();
  }

  /** Drawing input of the active engine (changes when the mode changes). */
  get drawing(): DrawingEngine | null {
    return this.engine?.drawing ?? null;
  }

  /** Serialised so rapid clicks cannot interleave engine teardown/creation. */
  setMode(mode: MapMode): Promise<void> {
    this.switching = this.switching.then(() => this.applyMode(mode));
    return this.switching;
  }

  flyTo(view: ViewState, options?: FlyToOptions): void {
    this.engine?.flyTo(view, options);
  }

  addMarker(marker: MapMarker): void {
    this.markers.set(marker.id, marker);
    this.engine?.addMarker(marker);
  }

  removeMarker(id: string): void {
    this.markers.delete(id);
    this.engine?.removeMarker(id);
  }

  addShape(shape: MapShape): void {
    this.shapes.set(shape.id, shape);
    this.engine?.addShape(shape);
  }

  removeShape(id: string): void {
    this.shapes.delete(id);
    this.engine?.removeShape(id);
  }

  onEngineChange(listener: () => void): Unsubscribe {
    this.engineListeners.add(listener);
    return () => this.engineListeners.delete(listener);
  }

  onViewChange(listener: ViewChangeListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    this.teardownEngine();
    this.listeners.clear();
    this.engineListeners.clear();
  }

  private async applyMode(mode: MapMode): Promise<void> {
    if (mode === this.mode) return;

    const next = await this.factory.create(mode);
    this.teardownEngine();

    next.mount(this.container, this.lastView);
    this.markers.forEach((marker) => next.addMarker(marker));
    this.shapes.forEach((shape) => next.addShape(shape));
    this.detachEngineListener = next.onViewChange((view) => this.handleViewChange(view));

    this.engine = next;
    this.mode = mode;
    this.handleViewChange(next.getView());
    this.engineListeners.forEach((listener) => listener());
  }

  private teardownEngine(): void {
    if (!this.engine) return;
    this.lastView = this.engine.getView();
    this.detachEngineListener?.();
    this.detachEngineListener = null;
    this.engine.destroy();
    this.engine = null;
    this.mode = null;
  }

  private handleViewChange(view: ViewState): void {
    this.lastView = view;
    this.listeners.forEach((listener) => listener(view));
  }
}
