import type * as maplibre from "maplibre-gl";
import { MAKILING_TRAIL_ID } from "../../constants/makiling-trail.js";
import {
  DEFAULT_TERRAIN_EXAGGERATION,
  TERRAIN_ENABLED,
} from "@constants/map-terrain";
import type { WALK_LIMITS } from "@constants/travel-modes";
import { dismissEphemeralOverlays } from "../overlay-stack.js";
import { deactivateMapModesExcept } from "./map-modes.js";
import type { TerrainStatus } from "./store-types.js";
import type { WaybackSnapshot } from "../wayback-imagery.js";

export class MapStore {
  mapInstance: maplibre.MapLibreMap | undefined = $state.raw();
}

export class MapViewStore {
  /** "My classes" in Layers: the planner's buildings stand out, the rest turn
   * into dots. */
  highlightMyBuildings: boolean = $state(false);
  /** Satellite imagery under the basemap labels (MapTiler raster). */
  satellite: boolean = $state(false);
  /** A locally changed Esri World Imagery Wayback release, when selected. */
  waybackSnapshot: WaybackSnapshot | null = $state(null);
  /** Live camera readout HUD (#964). Persisted: map debugging spans reloads. */
  cameraDebug: boolean = $state(
    typeof localStorage !== "undefined" &&
      localStorage.getItem("camera-debug") === "true",
  );

  toggleCameraDebug = () => {
    this.cameraDebug = !this.cameraDebug;
    try {
      localStorage.setItem("camera-debug", String(this.cameraDebug));
    } catch {
      // Private mode: the toggle still works for this session.
    }
  };

  toggleSatellite = () => {
    this.satellite = !this.satellite;
    if (!this.satellite) this.waybackSnapshot = null;
  };

  setWaybackSnapshot = (snapshot: WaybackSnapshot | null) => {
    this.waybackSnapshot = snapshot;
    this.satellite = true;
  };

  toggleHighlightMyBuildings = () => {
    this.highlightMyBuildings = !this.highlightMyBuildings;
  };
}

/** What the one floating map panel shows. */
export type MapPanelPage =
  | "layers"
  | "pins"
  | "tools"
  | "camera"
  | "classes"
  | "more"
  | "walking"
  | "measure"
  | "hotlines"
  | "missing"
  | "contribute"
  | "fix"
  | "photo-of"
  | "suggest"
  | "suggestions"
  | "sent"
  | "group";

/** Places one pin speaks for, listed when zooming in can't separate them. */
export type PinGroup = {
  places: {
    id: number;
    label: string;
    kind: string;
    icon: string;
    open: () => void;
  }[];
  tone: string;
  at: { lat: number; lng: number };
  /** Where its pin stands on screen. */
  screen: { x: number; y: number };
};

export class MapToolsStore {
  group: PinGroup | null = $state.raw(null);
  open = $state(false);
  page: MapPanelPage = $state("layers");
  groupOpen = $derived(this.open && this.page === "group");

  show = (page: MapPanelPage) => {
    dismissEphemeralOverlays();
    this.page = page;
    this.open = true;
  };

  toggle = (page: MapPanelPage = "layers") => {
    if (this.open && this.page === page) this.open = false;
    else this.show(page);
  };

  close = () => {
    this.open = false;
  };
}

export class TerrainStore {
  enabled: boolean = $state(false);
  menuOpen: boolean = $state(false);
  exaggeration: number = $state(DEFAULT_TERRAIN_EXAGGERATION);
  status: TerrainStatus = $state("idle");
  message: string | null = $state(null);
  resetNonce: number = $state(0);

  toggleMenu = () => {
    this.menuOpen = !this.menuOpen;
  };

  closeMenu = () => {
    this.menuOpen = false;
  };

  enable = () => {
    // Single gate for every enable path (toggle, controls, restored state):
    // campuses without terrain data (campusTerrain.enabled = false) stay flat.
    if (!TERRAIN_ENABLED) return;
    this.enabled = true;
    this.status = "loading";
    this.message = null;
    deactivateMapModesExcept("terrain");
  };

  disable = () => {
    this.enabled = false;
    this.status = "idle";
    this.message = null;
  };

  toggle = () => {
    if (this.enabled) this.disable();
    else this.enable();
  };

  setExaggeration = (value: number) => {
    this.exaggeration = value;
  };

  markLoading = () => {
    if (!this.enabled) return;
    this.status = "loading";
    this.message = null;
  };

  markActive = () => {
    if (!this.enabled) return;
    this.status = "active";
    this.message = null;
  };

  markUnavailable = (message: string) => {
    this.enabled = false;
    this.status = "unavailable";
    this.message = message;
  };

  requestReset = () => {
    this.resetNonce += 1;
  };
}

const TRAIL_LAYER_KEY = "makiling-trail-layer";

function readTrailLayerPref(): boolean {
  try {
    return globalThis.localStorage?.getItem(TRAIL_LAYER_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Makiling trail (#716): the map layer (remembered across visits and carried
 * in ?layers=trail), the trail sheet, and which stop it shows. Camera
 * requests are nonces the trail map layer answers.
 */
export class TrailStore {
  enabled: boolean = $state(readTrailLayerPref());
  /** The trail the sheet and the map's stop dots show. */
  trailId: string = $state(MAKILING_TRAIL_ID);
  /** The trail sheet is open (overview, or a stop when one is selected). */
  sheetOpen: boolean = $state(false);
  selectedStopId: string | null = $state(null);
  /** Bumped to fit the whole trail in the visible map. */
  frameNonce: number = $state(0);
  /** Bumped to fly to the selected stop. */
  flyNonce: number = $state(0);

  private setEnabled(on: boolean) {
    this.enabled = on;
    try {
      globalThis.localStorage?.setItem(TRAIL_LAYER_KEY, String(on));
    } catch {
      // Private mode: the toggle still works for this session.
    }
  }

  toggle = () => {
    if (this.enabled) this.disable();
    else this.enable();
  };

  enable = () => {
    this.setEnabled(true);
  };

  /** Hiding the trail closes its sheet too: it describes a line no longer drawn. */
  disable = () => {
    this.setEnabled(false);
    this.closeSheet();
  };

  /** Show a trail and its sheet, at the overview or at one stop. */
  openSheet = (stopId: string | null = null, trailId = this.trailId) => {
    this.enable();
    this.trailId = trailId;
    this.sheetOpen = true;
    this.selectedStopId = stopId;
  };

  closeSheet = () => {
    this.sheetOpen = false;
    this.selectedStopId = null;
  };

  selectTrail = (trailId: string) => {
    this.trailId = trailId;
    this.selectedStopId = null;
  };

  selectStop = (stopId: string | null) => {
    this.selectedStopId = stopId;
  };

  requestFrame = () => {
    this.enable();
    this.frameNonce += 1;
  };

  flyToStop = (stopId: string) => {
    this.selectedStopId = stopId;
    this.flyNonce += 1;
  };
}

/**
 * Travel-time isochrone tool (#847): tap the map, every path segment colors
 * by walking minutes from that point. Owns map clicks, so it registers as an
 * exclusive map mode. Engine work happens in Map.svelte; this holds UI state.
 */
type ToolPoint = { lat: number; lng: number; label: string };

/** A building or dorm within reach of the walking-time start. */
export type ReachedPlace = {
  kind: "building" | "dorm";
  name: string;
  lat: number;
  lng: number;
  minutes: number;
};

export class TravelTimeStore {
  active: boolean = $state(false);
  origin: ToolPoint | null = $state(null);
  /** Waiting for a place to start from: the next tap on the map is it. */
  choosing: boolean = $state(false);
  limit: (typeof WALK_LIMITS)[number] = $state(10);
  /** "outside": the start is too far from any path we know. */
  status: "idle" | "loading" | "ready" | "error" | "outside" = $state("idle");
  reached: ReachedPlace[] = $state([]);
  /** Bumped to load again after a failure. */
  attempt: number = $state(0);

  enable = () => {
    this.active = true;
    this.choosing = this.origin === null;
    deactivateMapModesExcept("travel-time");
    dismissEphemeralOverlays();
  };

  disable = () => {
    this.active = false;
    this.origin = null;
    this.choosing = false;
    this.reached = [];
    this.status = "idle";
  };

  setOrigin = (lat: number, lng: number, label = "Dropped pin") => {
    this.origin = { lat, lng, label };
    this.choosing = false;
  };
}

export type MeasureLeg = { seconds: number; meters: number } | null;
export type MeasureSummaries = {
  walk: MeasureLeg[];
  cycle: MeasureLeg[];
  drive: MeasureLeg[];
};

const emptySummaries = (): MeasureSummaries => ({
  walk: [],
  cycle: [],
  drive: [],
});

/**
 * Measure-route tool (#848): each tap adds a point, legs follow the shortest
 * paths on the walk graph, and the panel shows walk, cycle and car times.
 * Engine work happens in Map.svelte; this holds the points and their legs.
 */
export class MeasureRouteStore {
  active: boolean = $state(false);
  waypoints: ToolPoint[] = $state([]);
  mode: "walk" | "cycle" | "drive" = $state("walk");
  summaries: MeasureSummaries = $state(emptySummaries());
  loadFailed: boolean = $state(false);
  /** The point open for changes. */
  selected: number | null = $state(null);
  /** The next tap moves that point instead of adding one. */
  moving: boolean = $state(false);
  /** The last point is too far from any path we know. */
  outside: boolean = $state(false);

  enable = () => {
    this.active = true;
    deactivateMapModesExcept("measure");
    dismissEphemeralOverlays();
  };

  disable = () => {
    this.active = false;
    this.clear();
  };

  /** A tap: a new point, or the new place of the one being moved. */
  addWaypoint = (lat: number, lng: number, label = "") => {
    const point = { lat, lng, label };
    if (this.moving && this.selected !== null) {
      this.waypoints = this.waypoints.map((old, i) =>
        i === this.selected ? point : old,
      );
      this.moving = false;
      return;
    }
    this.selected = null;
    this.waypoints = [...this.waypoints, point];
  };

  removeWaypoint = (index: number) => {
    this.waypoints = this.waypoints.filter((_, i) => i !== index);
    this.select(null);
  };

  select = (index: number | null) => {
    this.selected = index;
    this.moving = false;
  };

  undo = () => {
    this.waypoints = this.waypoints.slice(0, -1);
    this.select(null);
  };

  clear = () => {
    this.waypoints = [];
    this.summaries = emptySummaries();
    this.outside = false;
    this.select(null);
  };

  setMode = (mode: "walk" | "cycle" | "drive") => {
    this.mode = mode;
  };

  setResults = (summaries: MeasureSummaries) => {
    this.summaries = summaries;
    this.loadFailed = false;
  };
}

export class Building3DStore {
  buildingName: string | null = $state(null);
  initialRoomCode: string | null = $state(null);
  initialEditMode: boolean = $state(false);

  open = (
    name: string,
    options?: { roomCode?: string; editMode?: boolean },
  ) => {
    dismissEphemeralOverlays();
    this.buildingName = name;
    this.initialRoomCode = options?.roomCode ?? null;
    this.initialEditMode = options?.editMode ?? false;
  };

  close = () => {
    this.buildingName = null;
    this.initialRoomCode = null;
    this.initialEditMode = false;
  };
}
