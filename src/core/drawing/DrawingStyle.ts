import type { MapShape } from "../types";
import type { ShapeDraft } from "./DrawingTool";

export interface DrawingStyle {
  readonly color: string;
  readonly width: number;
  readonly fillColor: string;
  readonly fillOpacity: number;
}

export const DEFAULT_DRAWING_STYLE: DrawingStyle = {
  color: "#d81b60",
  width: 3,
  fillColor: "#d81b60",
  fillOpacity: 0.3,
};

export const PREVIEW_STYLE: DrawingStyle = {
  color: "#ff9800",
  width: 2,
  fillColor: "#ff9800",
  fillOpacity: 0.2,
};

export function styleDraft(draft: ShapeDraft, id: string, style: DrawingStyle): MapShape {
  const stroke = { id, color: style.color, width: style.width };
  if (draft.kind === "polyline") return { ...draft, ...stroke };
  return { ...draft, ...stroke, fillColor: style.fillColor, fillOpacity: style.fillOpacity };
}
