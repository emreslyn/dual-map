import type { DrawingSession } from "../core/drawing/DrawingSession";

/** Right-hand drawing editor. Pure UI: all behaviour is delegated to DrawingSession. */
export class DrawingPanel {
  private readonly toolButtons = new Map<string, HTMLButtonElement>();
  private readonly hint = document.createElement("p");
  private readonly list = document.createElement("ul");

  constructor(
    root: HTMLElement,
    private readonly session: DrawingSession,
  ) {
    this.hint.className = "hint";

    root.append(
      this.heading("Drawing editor"),
      this.buildTools(),
      this.hint,
      this.buildActions(),
      this.heading("Style"),
      this.buildStyle(),
      this.heading("Features"),
      this.list,
    );

    session.onChange(() => this.render());
    window.addEventListener("keydown", (event) => this.onKeyDown(event), true);
    this.render();
  }

  private buildTools(): HTMLElement {
    const grid = document.createElement("div");
    grid.className = "tool-grid";
    this.session.descriptors.forEach((descriptor) => {
      const button = document.createElement("button");
      button.textContent = descriptor.label;
      button.addEventListener("click", () => {
        const active = this.session.activeToolId === descriptor.id;
        this.session.selectTool(active ? null : descriptor.id);
        button.blur(); // keep Enter for "finish", not for re-clicking the button
      });
      grid.appendChild(button);
      this.toolButtons.set(descriptor.id, button);
    });
    return grid;
  }

  private buildActions(): HTMLElement {
    const row = document.createElement("div");
    row.className = "row";
    const finish = this.button("Finish (Enter)", () => this.session.finish());
    const cancel = this.button("Cancel (Esc)", () => this.session.cancel());
    row.append(finish, cancel);
    return row;
  }

  private buildStyle(): HTMLElement {
    const { style } = this.session;
    const box = document.createElement("div");
    box.className = "style-grid";
    box.append(
      this.field("Stroke", this.input("color", style.color, (v) => this.session.setStyle({ color: v }))),
      this.field("Fill", this.input("color", style.fillColor, (v) => this.session.setStyle({ fillColor: v }))),
      this.field("Width", this.input("range", String(style.width), (v) => this.session.setStyle({ width: Number(v) }), { min: "1", max: "10", step: "1" })),
      this.field("Opacity", this.input("range", String(style.fillOpacity), (v) => this.session.setStyle({ fillOpacity: Number(v) }), { min: "0", max: "1", step: "0.05" })),
    );
    return box;
  }

  private render(): void {
    const activeId = this.session.activeToolId;
    this.toolButtons.forEach((button, id) => button.setAttribute("aria-pressed", String(id === activeId)));

    const descriptor = this.session.descriptors.find((d) => d.id === activeId);
    this.hint.textContent = descriptor?.hint ?? "Select a tool to start drawing.";

    this.list.replaceChildren(
      ...this.session.items.map((item) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = item.label;
        row.append(label, this.button("×", () => this.session.removeItem(item.id), `Delete ${item.label}`));
        return row;
      }),
    );
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!this.session.activeToolId) return;
    if (event.key === "Enter") {
      event.preventDefault();
      this.session.finish();
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.session.cancel();
    }
  }

  // ---- tiny DOM helpers --------------------------------------------------

  private heading(text: string): HTMLElement {
    const h = document.createElement("h3");
    h.textContent = text;
    return h;
  }

  private button(text: string, onClick: () => void, title?: string): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = text;
    if (title) b.title = title;
    b.addEventListener("click", onClick);
    return b;
  }

  private input(
    type: string,
    value: string,
    onInput: (value: string) => void,
    attrs: Record<string, string> = {},
  ): HTMLInputElement {
    const el = document.createElement("input");
    el.type = type;
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.value = value;
    el.addEventListener("input", () => onInput(el.value));
    return el;
  }

  private field(label: string, control: HTMLElement): HTMLElement {
    const wrapper = document.createElement("label");
    const text = document.createElement("span");
    text.textContent = label;
    wrapper.append(text, control);
    return wrapper;
  }
}
