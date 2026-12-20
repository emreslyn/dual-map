import type { DrawingToolDescriptor } from "../DrawingTool";
import { CircleTool } from "./CircleTool";
import { EllipseTool } from "./EllipseTool";
import { PointTool } from "./PointTool";
import { PolygonTool } from "./PolygonTool";
import { PolylineTool } from "./PolylineTool";
import { RectangleTool } from "./RectangleTool";
import { SquareTool } from "./SquareTool";

/** Register a new tool by adding one descriptor here. */
export const DEFAULT_TOOLS: readonly DrawingToolDescriptor[] = [
  { id: "point", label: "Point", hint: "Click to place a point.", create: (s) => new PointTool(s) },
  { id: "polyline", label: "Line", hint: "Click to add vertices. Double-click or Enter to finish.", create: (s) => new PolylineTool(s) },
  { id: "polygon", label: "Polygon", hint: "Click to add vertices. Double-click or Enter to finish.", create: (s) => new PolygonTool(s) },
  { id: "circle", label: "Circle", hint: "Press at the center and drag to set the radius.", create: (s) => new CircleTool(s) },
  { id: "ellipse", label: "Ellipse", hint: "Drag between two opposite corners of its bounding box.", create: (s) => new EllipseTool(s) },
  { id: "rectangle", label: "Rectangle", hint: "Drag between two opposite corners.", create: (s) => new RectangleTool(s) },
  { id: "square", label: "Square", hint: "Press at a corner and drag to set the size.", create: (s) => new SquareTool(s) },
];
