import type { MapMode } from "../core/types";

/** Presentational control. Knows nothing about maps; reports user intent. */
export class ModeToggle {
  private readonly buttons = new Map<MapMode, HTMLButtonElement>();

  constructor(
    host: HTMLElement,
    modes: readonly MapMode[],
    private readonly onSelect: (mode: MapMode) => Promise<void>,
  ) {
    modes.forEach((mode) => {
      const button = document.createElement("button");
      button.textContent = mode;
      button.addEventListener("click", () => void this.select(mode));
      host.appendChild(button);
      this.buttons.set(mode, button);
    });
  }

  setActive(active: MapMode): void {
    this.buttons.forEach((button, mode) =>
      button.setAttribute("aria-pressed", String(mode === active)),
    );
  }

  private async select(mode: MapMode): Promise<void> {
    this.setBusy(true);
    try {
      await this.onSelect(mode);
      this.setActive(mode);
    } finally {
      this.setBusy(false);
    }
  }

  private setBusy(busy: boolean): void {
    this.buttons.forEach((button) => (button.disabled = busy));
  }
}
