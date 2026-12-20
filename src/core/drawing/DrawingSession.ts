import type { GeneratedGeometry } from "../generation/GeometryGenerator";
import type { GeometryKind, GeoPosition, Unsubscribe } from "../types";
import type { DrawingHost } from "./DrawingHost";
import {
  DEFAULT_DRAWING_STYLE,
  PREVIEW_STYLE,
  styleDraft,
  type DrawingStyle,
} from "./DrawingStyle";
import type {
  DrawingSink,
  DrawingTool,
  DrawingToolDescriptor,
  ShapeDraft,
} from "./DrawingTool";

export interface DrawnItem {
  readonly id: string;
  readonly label: string;
  readonly isMarker: boolean;
}

const PREVIEW_ID = "__draw_preview__";

/**
 * Engine-agnostic drawing editor state: active tool, style, drawn features.
 * Talks to the map only through DrawingHost and DrawingEngine, so the same
 * code drives 2D and 3D.
 */
export class DrawingSession {
  private readonly tools = new Map<string, DrawingTool>();
  private readonly listeners = new Set<() => void>();
  private readonly detachEngineListener: Unsubscribe;

  private activeId: GeometryKind | null = null;
  private drawn: DrawnItem[] = [];
  private currentStyle: DrawingStyle = DEFAULT_DRAWING_STYLE;
  private counter = 0;

  private readonly sink: DrawingSink = {
    preview: (draft) => this.showPreview(draft),
    commitShape: (draft) => this.commitShape(draft),
    commitPoint: (position) => this.commitPoint(position),
  };

  constructor(
    private readonly host: DrawingHost,
    readonly descriptors: readonly DrawingToolDescriptor[],
  ) {
    descriptors.forEach((d) => this.tools.set(d.id, d.create(this.sink)));
    this.detachEngineListener = host.onEngineChange(() => this.handleEngineChange());
  }

  get activeToolId(): GeometryKind | null {
    return this.activeId;
  }

  get items(): readonly DrawnItem[] {
    return this.drawn;
  }

  get style(): DrawingStyle {
    return this.currentStyle;
  }

  selectTool(id: GeometryKind | null): void {
    if (id === this.activeId) return;
    this.deactivate();
    this.activeId = id;
    this.activate();
    this.emit();
  }

  finish(): void {
    this.activeTool()?.finish();
  }

  /** Discards the in-progress drawing and leaves drawing mode. */
  cancel(): void {
    this.selectTool(null);
  }

  setStyle(patch: Partial<DrawingStyle>): void {
    this.currentStyle = { ...this.currentStyle, ...patch };
    this.emit();
  }

  removeItem(id: string): void {
    const item = this.drawn.find((candidate) => candidate.id === id);
    if (!item) return;
    this.removeFromMap(item);
    this.drawn = this.drawn.filter((candidate) => candidate.id !== id);
    this.counter--;
    this.emit();
  }

  /** Removes every drawn or generated feature in one batch. */
  clearAll(): void {
    if (this.drawn.length === 0) return;
    this.host.batch(() => this.drawn.forEach((item) => this.removeFromMap(item)));
    this.drawn = [];
    this.counter = 0;
    this.emit();
  }

  /** Adds pre-built geometries (e.g. generated ones) using the current style. */
  addFeatures(features: readonly GeneratedGeometry[]): void {
    this.host.batch(() =>
      features.forEach((feature) =>
        feature.type === "point"
          ? this.placePoint(feature.position)
          : this.placeShape(feature.draft),
      ),
    );
    this.emit();
  }

  onChange(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    this.deactivate();
    this.detachEngineListener();
    this.listeners.clear();
  }

  // ---- internals ---------------------------------------------------------

  private activeTool(): DrawingTool | null {
    return this.activeId ? (this.tools.get(this.activeId) ?? null) : null;
  }

  private activate(): void {
    const tool = this.activeTool();
    const engine = this.host.drawing;
    if (tool && engine) engine.enable(tool);
  }

  private deactivate(): void {
    this.activeTool()?.reset();
    this.host.drawing?.disable();
  }

  /** The 2D/3D engine was replaced: restart input capture on the new one. */
  private handleEngineChange(): void {
    this.activeTool()?.reset();
    this.activate();
  }

  private showPreview(draft: ShapeDraft | null): void {
    if (!draft) {
      this.host.removeShape(PREVIEW_ID);
      return;
    }
    this.host.addShape(styleDraft(draft, PREVIEW_ID, PREVIEW_STYLE));
  }

  private commitShape(draft: ShapeDraft): void {
    this.placeShape(draft);
    this.emit();
  }

  private commitPoint(position: GeoPosition): void {
    this.placePoint(position);
    this.emit();
  }

  private placeShape(draft: ShapeDraft): void {
    const { id, label } = this.nextIdentity(draft.kind);
    this.host.addShape(styleDraft(draft, id, this.currentStyle));
    this.drawn = [...this.drawn, { id, label, isMarker: false }];
  }

  private placePoint(position: GeoPosition): void {
    const { id, label } = this.nextIdentity("point");
    this.host.addMarker({ id, label, position, color: this.currentStyle.color });
    this.drawn = [...this.drawn, { id, label, isMarker: true }];
  }

  private removeFromMap(item: DrawnItem): void {
    if (item.isMarker) this.host.removeMarker(item.id);
    else this.host.removeShape(item.id);
  }

  private nextIdentity(kind: GeometryKind): { id: string; label: string } {
    this.counter += 1;
    const toolLabel = this.descriptors.find((d) => d.id === kind)?.label ?? "Feature";
    return { id: `draw-${this.counter}`, label: `${toolLabel} ${this.counter}` };
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }
}
