import { beforeEach, describe, expect, test } from "vitest";
import {
  Building3DStore,
  MapToolsStore,
  MapViewStore,
  TerrainStore,
} from "./map-stores.svelte";
import { mapEditStore, mapToolsStore, terrainStore } from "@lib/store.svelte";

describe("MapToolsStore", () => {
  let store: MapToolsStore;

  beforeEach(() => {
    store = new MapToolsStore();
  });

  test("toggle opens and closes flyout", () => {
    expect(store.open).toBe(false);
    store.toggle();
    expect(store.open).toBe(true);
    store.toggle();
    expect(store.open).toBe(false);
  });

  test("one panel: a page replaces another, and closes when asked again", () => {
    store.show("tools");
    expect(store.page).toBe("tools");
    store.toggle("layers");
    expect(store.open).toBe(true);
    expect(store.page).toBe("layers");
    store.toggle("layers");
    expect(store.open).toBe(false);
  });
});

describe("TerrainStore", () => {
  let store: TerrainStore;

  beforeEach(() => {
    store = new TerrainStore();
    mapEditStore.close();
    mapToolsStore.close();
  });

  test("enable sets loading and disables map edit", () => {
    mapEditStore.enable();
    store.enable();
    expect(store.enabled).toBe(true);
    expect(store.status).toBe("loading");
    expect(mapEditStore.enabled).toBe(false);
  });

  test("markUnavailable disables terrain and stores message", () => {
    store.enable();
    store.markUnavailable("Offline");
    expect(store.enabled).toBe(false);
    expect(store.status).toBe("unavailable");
    expect(store.message).toBe("Offline");
  });
});

describe("MapViewStore", () => {
  test("cameraDebug persists to localStorage and hydrates in a new instance", () => {
    localStorage.removeItem("camera-debug");
    const store = new MapViewStore();
    expect(store.cameraDebug).toBe(false);
    store.toggleCameraDebug();
    expect(localStorage.getItem("camera-debug")).toBe("true");

    const rehydrated = new MapViewStore();
    expect(rehydrated.cameraDebug).toBe(true);
    rehydrated.toggleCameraDebug();
    expect(localStorage.getItem("camera-debug")).toBe("false");
    localStorage.removeItem("camera-debug");
  });

  test("My classes is off until asked for", () => {
    const store = new MapViewStore();
    expect(store.highlightMyBuildings).toBe(false);
    store.toggleHighlightMyBuildings();
    expect(store.highlightMyBuildings).toBe(true);
  });
});

describe("Building3DStore", () => {
  test("open and close building viewer", () => {
    const store = new Building3DStore();
    store.open("Test Hall");
    expect(store.buildingName).toBe("Test Hall");
    store.close();
    expect(store.buildingName).toBeNull();
  });
});

describe("terrain singleton exclusivity", () => {
  beforeEach(() => {
    terrainStore.disable();
    mapEditStore.close();
  });

  test("terrain enable closes map edit on shared singletons", () => {
    mapEditStore.enable();
    terrainStore.enable();
    expect(mapEditStore.enabled).toBe(false);
    expect(terrainStore.enabled).toBe(true);
  });
});
