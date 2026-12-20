import type { ViewState } from "../core/types";

export class StatusBar {
  constructor(private readonly element: HTMLElement) {}

  render(mode: string | null, view: ViewState): void {
    const { center, zoom, bearing, pitch } = view;
    this.element.textContent =
      `${mode ?? "-"} | ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)} | ` +
      `z${zoom.toFixed(2)} | brg ${bearing.toFixed(0)}° | pitch ${pitch.toFixed(0)}°`;
  }
}
