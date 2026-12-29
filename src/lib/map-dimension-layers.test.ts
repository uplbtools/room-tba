import { describe, expect, test } from "bun:test";
import type { Map as MapLibreMap } from "maplibre-gl";
import { isMap2DPitch } from "@constants/map-dimension";
import {
  enterFlatMapDimension,
  enterTiltedMapDimension,
  syncBuildingLayersForDimension,
} from "./map-dimension-layers";

type Layer = {
  id: string;
  type: "fill" | "fill-extrusion" | "raster";
  minzoom: number;
  maxzoom?: number;
  layout?: { visibility: "visible" | "none" };
};

function fakeMap(layers: Layer[]) {
  const state = structuredClone(layers);
  const getLayer = (id: string) => state.find((layer) => layer.id === id);
  const map = {
    getLayer,
    setLayoutProperty: (
      id: string,
      property: string,
      value: "visible" | "none",
    ) => {
      if (property === "visibility")
        getLayer(id)!.layout = { visibility: value };
    },
    setLayerZoomRange: (id: string, minzoom: number, maxzoom: number) => {
      Object.assign(getLayer(id)!, { minzoom, maxzoom });
    },
  } as unknown as MapLibreMap;
  const visibleAt = (id: string, zoom: number) => {
    const layer = getLayer(id);
    return (
      !!layer &&
      layer.layout?.visibility !== "none" &&
      zoom >= layer.minzoom &&
      zoom < (layer.maxzoom ?? Infinity)
    );
  };
  return { map, state, visibleAt };
}

describe("building layers across map dimensions", () => {
  test("keeps OpenFreeMap-style flat footprints visible when tilted above 1 degree (#1770)", () => {
    const layers: Layer[] = [{ id: "building", type: "fill", minzoom: 12 }];
    const { map, state, visibleAt } = fakeMap(layers);
    for (const pitch of [0, 1, 1.01, 15, 60, 0]) {
      syncBuildingLayersForDimension(map, isMap2DPitch(pitch), false);
      expect(visibleAt("building", 16.85)).toBe(true);
    }
    expect(state).toEqual(layers);
  });

  test("preserves the native fallback range and visibility in terrain mode", () => {
    const layers: Layer[] = [{ id: "building", type: "fill", minzoom: 12 }];
    const { map, state, visibleAt } = fakeMap(layers);
    for (const terrain of [true, false, true]) {
      syncBuildingLayersForDimension(map, false, terrain);
      expect(visibleAt("building", 12.5)).toBe(true);
      expect(visibleAt("building", 16.85)).toBe(true);
    }
    expect(state).toEqual(layers);
  });

  test("preserves the original flat/3D transition with a real extrusion layer", () => {
    const { map, visibleAt } = fakeMap([
      { id: "building", type: "fill", minzoom: 13, maxzoom: 14 },
      { id: "building-3d", type: "fill-extrusion", minzoom: 14 },
    ]);
    enterFlatMapDimension(map, false);
    expect(visibleAt("building", 16.85)).toBe(true);
    expect(visibleAt("building-3d", 16.85)).toBe(false);
    enterTiltedMapDimension(map, false);
    expect(visibleAt("building", 13.5)).toBe(true);
    expect(visibleAt("building", 16.85)).toBe(false);
    expect(visibleAt("building-3d", 16.85)).toBe(true);
    enterTiltedMapDimension(map, true);
    expect(visibleAt("building", 16.85)).toBe(true);
    expect(visibleAt("building-3d", 16.85)).toBe(false);
    enterFlatMapDimension(map, false);
    expect(visibleAt("building", 16.85)).toBe(true);
  });

  test("leaves raster-only basemaps unchanged", () => {
    const layers: Layer[] = [{ id: "osm", type: "raster", minzoom: 0 }];
    const { map, state } = fakeMap(layers);
    syncBuildingLayersForDimension(map, false, false);
    expect(state).toEqual(layers);
  });
});
