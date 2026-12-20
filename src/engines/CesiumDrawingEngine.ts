import {
  Cartesian2,
  Cartographic,
  Math as CesiumMath,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  type Viewer,
} from "cesium";

import type { DrawingEngine, DrawingInputHandler } from "../core/drawing/DrawingEngine";
import type { GeoPosition } from "../core/types";

/** 3D DrawingEngine: Cesium screen events picked on the globe -> geographic positions. */
export class CesiumDrawingEngine implements DrawingEngine {
  private events: ScreenSpaceEventHandler | null = null;

  constructor(private readonly viewer: Viewer) {}

  get isEnabled(): boolean {
    return this.events !== null;
  }

  enable(handler: DrawingInputHandler): void {
    this.disable();

    // Viewer's built-in double-click "track entity" would fight with finishing a shape.
    this.viewer.screenSpaceEventHandler.removeInputAction(ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

    const events = new ScreenSpaceEventHandler(this.viewer.scene.canvas);
    const forward =
      (action: (position: GeoPosition) => void) =>
      (movement: { position: Cartesian2 }) => {
        const position = this.pick(movement.position);
        if (position) action(position);
      };

    events.setInputAction(forward((p) => handler.onClick(p)), ScreenSpaceEventType.LEFT_CLICK);
    events.setInputAction(forward((p) => handler.onDoubleClick(p)), ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    events.setInputAction(forward((p) => handler.onPointerDown(p)), ScreenSpaceEventType.LEFT_DOWN);
    events.setInputAction(forward((p) => handler.onPointerUp(p)), ScreenSpaceEventType.LEFT_UP);
    events.setInputAction(
      (movement: { endPosition: Cartesian2 }) => {
        const position = this.pick(movement.endPosition);
        if (position) handler.onPointerMove(position);
      },
      ScreenSpaceEventType.MOUSE_MOVE,
    );

    this.events = events;
    this.setCameraGesturesEnabled(false);
    this.viewer.scene.canvas.style.cursor = "crosshair";
  }

  disable(): void {
    if (!this.events) return;
    this.events.destroy();
    this.events = null;
    this.setCameraGesturesEnabled(true);
    this.viewer.scene.canvas.style.cursor = "";
  }

  /** Wheel/right-drag zoom stays on; rotate, pan, tilt and look are suspended. */
  private setCameraGesturesEnabled(enabled: boolean): void {
    const controller = this.viewer.scene.screenSpaceCameraController;
    controller.enableRotate = enabled;
    controller.enableTranslate = enabled;
    controller.enableTilt = enabled;
    controller.enableLook = enabled;
  }

  private pick(screenPosition: Cartesian2): GeoPosition | null {
    const { camera, scene } = this.viewer;
    const cartesian = camera.pickEllipsoid(screenPosition, scene.globe.ellipsoid);
    if (!cartesian) return null; // pointer is off the globe
    const geo = Cartographic.fromCartesian(cartesian);
    return { lng: CesiumMath.toDegrees(geo.longitude), lat: CesiumMath.toDegrees(geo.latitude) };
  }
}
