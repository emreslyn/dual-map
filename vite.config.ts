import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";

const CESIUM_SOURCE = "node_modules/cesium/Build/Cesium";
const CESIUM_DEST = "cesiumStatic"; // keep in sync with src/config/defaults.ts
const MAPLIBRE_DEST = "maplibreStatic"; // keep in sync with src/config/defaults.ts

export default defineConfig({
  plugins: [
    viteStaticCopy({
      targets: [
        ...["ThirdParty", "Workers", "Assets", "Widgets"].map((dir) => ({
          src: `${CESIUM_SOURCE}/${dir}`,
          dest: CESIUM_DEST,
        })),
        {
          src: "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
          dest: MAPLIBRE_DEST,
        },
      ],
    }),
  ],
});
