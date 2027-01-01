import { isMap2DPitch, THREE_D_PITCH } from "@constants/map-dimension";
import {
  enterFlatMapDimension,
  enterTiltedMapDimension,
} from "./map-dimension-layers";
import { mapStore, terrainStore } from "./store.svelte";

/** Tilt the map to see buildings in 3D, or lay it flat. Its turn is kept. */
export function setMapTilted(tilted: boolean) {
  const map = mapStore.mapInstance;
  if (!map || tilted !== isMap2DPitch(map.getPitch())) return;
  if (tilted) {
    map.easeTo({ pitch: THREE_D_PITCH, duration: 400 });
    map.once("moveend", () =>
      enterTiltedMapDimension(map, terrainStore.enabled),
    );
    return;
  }
  enterFlatMapDimension(map, terrainStore.enabled);
  map.easeTo({ pitch: 0, duration: 400 });
}
