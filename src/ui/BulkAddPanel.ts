import type { DrawingSession } from "../core/drawing/DrawingSession";
import type { GeometryGenerator } from "../core/generation/GeometryGenerator";
import type { GeoExtent, GeometryKind } from "../core/types";

export interface BulkAddOptions {
  readonly session: DrawingSession;
  readonly generator: GeometryGenerator;
  readonly extent: GeoExtent;
  readonly extentLabel: string;
  readonly defaultCount: number;
  readonly maxCount: number;
  /** Called after features were added, e.g. to fly to the extent. */
  readonly onAdded?: () => void;
}

/** Number input + geometry type + Add / Remove all. Pure UI over DrawingSession. */
export class BulkAddPanel {
  private readonly count = document.createElement("input");
  private readonly type = document.createElement("select");
  private readonly removeButton = document.createElement("button");

  constructor(
    root: HTMLElement,
    private readonly options: BulkAddOptions,
  ) {
    const { session, defaultCount, maxCount, extentLabel } = options;

    const title = document.createElement("h3");
    title.textContent = `Bulk add (${extentLabel} extent)`;

    this.count.type = "number";
    this.count.min = "1";
    this.count.max = String(maxCount);
    this.count.step = "1";
    this.count.value = String(defaultCount);

    session.descriptors.forEach((descriptor) => {
      const option = document.createElement("option");
      option.value = descriptor.id;
      option.textContent = descriptor.label;
      this.type.appendChild(option);
    });

    const addButton = this.button("Add", () => this.add());
    addButton.classList.add("primary");
    this.removeButton.textContent = "Remove all";
    this.removeButton.addEventListener("click", () => session.clearAll());

    const buttons = document.createElement("div");
    buttons.className = "row";
    buttons.append(addButton, this.removeButton);

    root.append(title, this.field("Count", this.count), this.field("Type", this.type), buttons);

    session.onChange(() => this.render());
    this.render();
  }

  private add(): void {
    const { session, generator, extent, onAdded } = this.options;
    const count = this.readCount();
    const kind = this.type.value as GeometryKind; // options come from the tool descriptors
    session.addFeatures(generator.generate(kind, count, extent));
    onAdded?.();
  }

  /** Clamps to 1..maxCount and writes the value back so the input never lies. */
  private readCount(): number {
    const parsed = Math.floor(Number(this.count.value));
    const count = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), this.options.maxCount) : 1;
    this.count.value = String(count);
    return count;
  }

  private render(): void {
    this.removeButton.disabled = this.options.session.items.length === 0;
  }

  private button(text: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = text;
    b.addEventListener("click", onClick);
    return b;
  }

  private field(label: string, control: HTMLElement): HTMLElement {
    const wrapper = document.createElement("label");
    const text = document.createElement("span");
    text.textContent = label;
    wrapper.append(text, control);
    return wrapper;
  }
}
