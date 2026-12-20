import type { MapEngine } from "./MapEngine";
import type { MapMode } from "./types";

export type MapEngineCreator = () => Promise<MapEngine>;

/**
 * Open/closed: new modes or engines are added via register(),
 * without touching existing code. Creators are async so heavy
 * libraries (Cesium) can be lazy-loaded.
 */
export class MapEngineFactory {
  private readonly creators = new Map<MapMode, MapEngineCreator>();

  register(mode: MapMode, creator: MapEngineCreator): this {
    this.creators.set(mode, creator);
    return this;
  }

  create(mode: MapMode): Promise<MapEngine> {
    const creator = this.creators.get(mode);
    if (!creator) {
      return Promise.reject(new Error(`No map engine registered for mode "${mode}"`));
    }
    return creator();
  }
}
