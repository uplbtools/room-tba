<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { Info } from "@lucide/svelte";
  import BottomSheet from "@ui/BottomSheet.svelte";
  import MapControlsStack, {
    type MapControlsController,
  } from "./map-chrome/MapControlsStack.svelte";
  import type { BottomSheetSnap } from "@lib/bottom-sheet-snap";
  import {
    MAPTILER_COPYRIGHT_URL,
    OSM_COPYRIGHT_URL,
  } from "@constants/data-license";
  import {
    getBasemapProvider,
    onBasemapProviderChange,
  } from "@lib/basemap-provider";
  import {
    adminAuthStore,
    building3DStore,
    queryStore,
    sidebarStore,
    termStore,
  } from "@lib/store.svelte";
  import { directionsTo } from "@lib/directions-to";
  import {
    type BuildingClass,
    fetchBuildingClasses,
    firstBuildingRooms,
  } from "@lib/local/data/utils";
  import { overlayFade } from "@lib/motion";
  import { floorName, roomStatus } from "@lib/room-day";
  import { isDateWithinTerm } from "@lib/term-calendar";
  import { getResolvedTheme } from "@lib/theme";
  import DesignIcon from "./DesignIcon.svelte";
  import Button from "./ui/Button.svelte";
  import Chip from "./ui/Chip.svelte";
  import Notice from "./ui/Notice.svelte";
  import PanelHeader from "./ui/PanelHeader.svelte";
  import Row from "./ui/Row.svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { getAppData } from "@lib/context";
  import type { RoomData } from "@lib/types";
  import {
    checkLocalBuildingRoom,
    getSyncKey,
    syncBuildingRooms,
  } from "@lib/local/data/sync";
  import { fetchBuildingFootprint } from "@lib/overpass";
  import { bundledFootprint } from "@lib/building-footprints";
  import { fetchBasemap } from "@lib/osm-basemap";
  import { trapFocus } from "@lib/focus-trap";
  import {
    footprintToLocalPolygon,
    placeRooms,
    approximateFootprint,
    defaultFloorCount,
    maxInferredFloor,
    pickNonOverlappingLabels,
    cameraFitDistance,
    isRoomLabelShown,
    type LabelBox,
    type LocalPolygonData,
    type RoomPlacement,
  } from "@lib/building-3d";
  import {
    inferBuildingPlacements,
    pointInPolygon,
    type InferredPlacement,
    type RoomPlacementInput,
  } from "@lib/room-placement";

  const appData = getAppData();
  const buildings = $derived(appData().loaded ? appData().buildings : []);

  let { name }: { name: string } = $props();

  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
  const mobile = new MediaQuery("max-width: 47.99rem");

  const FLOOR_HEIGHT = 3.5;
  /** Gap between storeys so each floor reads as its own band. */
  const FLOOR_GAP = 0.45;
  // Set once per opening, like the ground that is drawn to match.
  const dark = getResolvedTheme() === "dark";
  const ROOM_COLOR = dark ? 0xff8f86 : 0x7b1818;
  const ROOM_HIGHLIGHT_COLOR = ROOM_COLOR;
  const ROOM_EDIT_COLOR = 0x2563eb;
  /** The building: lit roof, dark walls, and the floor being looked at. */
  const ROOF_COLOR = dark ? 0xb63a34 : 0x9b2a27;
  const WALL_COLOR = dark ? 0x3d100e : 0x4d1212;
  const OPEN_FLOOR_COLOR = dark ? 0x5e1714 : 0xfdefee;
  const OPEN_WALL_COLOR = dark ? 0x4a1210 : 0xdcc4c2;
  const LINE_COLOR = dark ? 0xff8f86 : 0xffffff;
  const OPEN_LINE_COLOR = dark ? 0xff8f86 : 0x7b1818;
  const NEIGHBOR_ROOF_COLOR = dark ? 0x46403d : 0xe6e0da;
  const NEIGHBOR_WALL_COLOR = dark ? 0x2f2a28 : 0xc8c0b6;
  /** Ground past the basemap's edge, near the campus style's land. */
  const LAND_COLOR = dark ? 0x211c1a : 0xf3f5f1;
  const FOV_DEG = 45;
  /**
   * Camera tilt, MapLibre-style (degrees from straight down). Past ~50° the
   * horizon creeps into a phone's short visible strip.
   */
  const DEFAULT_PITCH_DEG = 45;
  const MAX_PITCH_DEG = 50;
  /** Share of the visible map the building fills when framed. */
  const FIT_FILL = 0.95;

  type RoomPositionPatchResponse = {
    success?: boolean;
    room?: RoomData | null;
    latest?: RoomData | null;
    error?: string;
    code?: string;
  };
  type RoomPositionDraft = { floor: number; x: number; y: number };

  let viewerFrameEl: HTMLDivElement | null = $state(null);
  let stageEl: HTMLDivElement | null = $state(null);
  let sheetSnap = $state<BottomSheetSnap>("peek");
  /** Stage pixels hidden behind the mobile sheet (MapLibre `padding.bottom`). */
  let padBottom = $state(0);
  /** Stage pixels beside the building that the card covers, on wider screens. */
  let padLeft = 0;
  let attributionOpen = $state(false);
  // Credit whoever served the ground tiles, as the campus map does (#885).
  let basemapProvider = $state(getBasemapProvider());
  /** Degrees clockwise from north, for the compass. */
  let cameraBearing = $state(0);
  let canvasContainer: HTMLDivElement | null = $state(null);
  let labelContainer: HTMLDivElement | null = $state(null);

  let loading = $state(true);
  let errorMsg: string | null = $state(null);
  let totalFloors = $state(1);
  let selectedFloor = $state<number | "all">("all");
  let activeRoomCode = $state<string | null>(null);
  let hoveredRoomCode = $state<string | null>(null);
  let footprintNote = $state<string | null>(null);
  /** True when OSM had no building here and we drew a stand-in box instead. */
  let footprintApproximate = $state(false);
  /** True when the OSM polygon we found does not contain this building's point. */
  let footprintUncertain = $state(false);
  let footprintOsmName = $state<string | null>(null);
  let acceptingSuggestions = $state(false);

  // Editor state
  let editMode = $state(false);
  let savedOverrides = $state<Map<string, RoomPositionDraft>>(new Map());
  let dirty = $state<Map<string, RoomPositionDraft>>(new Map());
  let savingRoomCodes = $state<Set<string>>(new Set());
  let savedRoomCodes = $state<Set<string>>(new Set());
  let failedRoomCodes = $state<Set<string>>(new Set());
  let saving = $derived(savingRoomCodes.size > 0);
  let editorStatus = $state<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Three.js objects (not reactive — just refs we hand off to render loop / cleanup).
  let scene: any = null;
  let camera: any = null;
  let renderer: any = null;
  let labelRenderer: any = null;
  let controls: any = null;
  let dragControls: any = null;
  let raycaster: any = null;
  let pointer: any = null;
  let pointerNDC: { x: number; y: number } | null = null;
  let frameId: number | null = null;
  let resizeObs: ResizeObserver | null = null;
  let onPointerMoveBound: ((e: PointerEvent) => void) | null = null;
  let onPointerLeaveBound: (() => void) | null = null;
  let onClickBound: ((e: MouseEvent) => void) | null = null;
  let disposers: Array<() => void> = [];
  let roomMeshes: Array<{
    mesh: any;
    placement: RoomPlacement;
    baseColor: number;
  }> = [];
  let floorGroups: Array<{
    floor: number;
    group: any;
    block: any;
    outline: any;
  }> = [];
  /** The three.js module, kept for camera maths outside init(). */
  let three: any = null;
  /** Until the user drags or zooms, padding changes re-frame the building. */
  let userMovedCamera = false;
  let cameraTween: {
    fromPos: any;
    toPos: any;
    fromTarget: any;
    toTarget: any;
    start: number;
    ms: number;
  } | null = null;
  /** Raycast targets, hoisted so the render loop stops rebuilding them. */
  let pickTargets: any[] = [];
  let initStarted = false;
  /** Only re-raycast when the pointer or the camera actually moved. */
  let pointerMoved = false;
  /**
   * Every CSS2D label in the scene, for the per-frame overlap pass. `w`/`h` are
   * measured lazily on first use; the text never changes so one read is enough.
   */
  let cssLabels: Array<{
    obj: any;
    el: HTMLElement;
    /** Lower wins the space: floor markers 0, room pins 1. */
    priority: number;
    code: string | null;
    w: number;
    h: number;
  }> = [];
  let labelProjection: any = null;

  let buildingRooms = $state<RoomData[]>([]);

  const buildingMeta = $derived(
    buildings.find((b) => b.buildingName === name) ?? null,
  );

  const roomInputs = $derived(
    buildingRooms.map<RoomPlacementInput>((r) => ({
      roomCode: r.code,
      buildingName: name,
      directions: r.directions,
    })),
  );

  const placements = $derived(
    polygon
      ? placeRooms(roomInputs, polygon, totalFloors, savedOverrides)
      : ([] as RoomPlacement[]),
  );

  /**
   * Rooms the inference can place that nobody has saved a position for yet.
   * These are exactly the pins an editor can accept into `room_positions`.
   */
  const suggestions = $derived.by(() => {
    if (!polygon) return new Map<string, InferredPlacement>();
    return inferBuildingPlacements(
      roomInputs,
      polygon,
      totalFloors,
      new Set(savedOverrides.keys()),
    );
  });

  let polygon: LocalPolygonData | null = $state(null);

  const ordinal = (floor: number) =>
    `${floor}${{ 1: "st", 2: "nd", 3: "rd" }[floor] ?? "th"}`;

  // Which class is on, as on the building's own page.
  let classes = $state.raw<BuildingClass[] | null>(null);
  const now = new Date();
  $effect(() => {
    const id = buildingMeta?.id;
    const termId = termStore.activeTermId;
    if (id == null) return;
    let live = true;
    void fetchBuildingClasses(id, termId ?? undefined).then((rows) => {
      if (live) classes = rows;
    });
    return () => {
      live = false;
    };
  });
  const inSession = $derived(
    termStore.activeTerm !== null &&
      termStore.activeTerm !== undefined &&
      isDateWithinTerm(termStore.activeTerm, now),
  );
  /** "No class until 1:00 PM", or null while nothing is known. */
  function statusOf(code: string) {
    const room = buildingRooms.find((row) => row.code === code);
    if (!room || !classes?.length || !inSession) return null;
    return roomStatus(
      classes.filter((row) => row.roomId === room.id),
      now,
    ).title;
  }

  const visibleRooms = $derived.by(() => {
    if (selectedFloor === "all") return placements;
    return placements.filter(
      (p) => (dirty.get(p.code)?.floor ?? p.floor) === selectedFloor,
    );
  });

  function close() {
    building3DStore.close();
  }

  // Today, Planner and You open over the map, not over this view of it.
  const openedScreen = sidebarStore.opened;
  $effect(() => {
    if (sidebarStore.opened !== openedScreen) close();
  });

  function openRoom(code: string) {
    close();
    queryStore.updateQuery({ type: "result", category: "room", value: code });
    queryStore.inputValue = code;
  }

  function directionsToRoom(code: string) {
    if (!buildingMeta) return;
    close();
    void directionsTo({
      lat: buildingMeta.lat,
      lng: buildingMeta.lon,
      label: code,
      roomCode: code,
    });
  }

  function toggleRoom(code: string, floor: number) {
    activeRoomCode = activeRoomCode === code ? null : code;
    if (activeRoomCode) selectedFloor = floor;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") close();
  }

  // `aria-modal="true"` tells assistive tech the rest of the page is inert, so
  // Tab has to honour that. Same shared trap the other modals use. Focus starts
  // on the heading: the first focusable was the FAQ link, which painted its
  // focus ring the moment the viewer opened from a tap.
  $effect(() => {
    if (!viewerFrameEl) return;
    return trapFocus(viewerFrameEl, {
      onEscape: close,
      initialFocus: viewerFrameEl,
    });
  });

  async function init() {
    if (!canvasContainer || !labelContainer) return;
    if (!buildingMeta?.lat || !buildingMeta?.lon) {
      errorMsg = "This building has no coordinates yet.";
      loading = false;
      return;
    }

    try {
      const { id: buildingId, lat, lon } = buildingMeta;
      // The committed manifest answers synchronously for every building the
      // generator has seen; only unknown buildings wait on Overpass.
      const bundled = bundledFootprint(name);

      // Room sync, the three.js chunks, saved positions, and the footprint
      // are independent, so none of them waits on another.
      const [, THREE, OrbitMod, CSS2DMod, DragMod, savedRes, osmFootprint] =
        await Promise.all([
          (async () => {
            // Server and local cache race, so a cold PGlite boot no longer
            // holds up the first frame; the cache write happens afterwards.
            buildingRooms = await firstBuildingRooms(
              buildingId,
              async (rooms) => {
                const roomsKey = await getSyncKey("rooms");
                const buildingChecker = await checkLocalBuildingRoom(
                  buildingId,
                  roomsKey,
                );
                await syncBuildingRooms(
                  buildingChecker,
                  buildingId,
                  rooms,
                  roomsKey,
                );
              },
            );
          })(),
          import("three"),
          import("three/examples/jsm/controls/OrbitControls.js"),
          import("three/examples/jsm/renderers/CSS2DRenderer.js"),
          import("three/examples/jsm/controls/DragControls.js"),
          fetch(`/api/positions?building=${encodeURIComponent(name)}`, {
            credentials: "same-origin",
          }).catch(() => null),
          bundled !== undefined ? bundled : fetchBuildingFootprint(lat, lon),
        ]);

      // Layer in any saved positions before we compute placements / build meshes.
      if (savedRes?.ok) {
        try {
          const data = (await savedRes.json()) as {
            positions?: Array<{
              roomCode: string;
              floor: number;
              x: number;
              y: number;
            }>;
          };
          const map = new Map<string, RoomPositionDraft>();
          for (const p of data.positions ?? []) {
            map.set(p.roomCode, { floor: p.floor, x: p.x, y: p.y });
          }
          savedOverrides = map;
        } catch {
          // ignore — we'll fall back to seeded mock placements.
        }
      }

      // When OSM has nothing here we fall back to a plain square around the
      // building's own coordinates so rooms can still be placed and browsed.
      // It is labelled as approximate everywhere it shows up — see
      // `footprintApproximate`.
      footprintApproximate = osmFootprint === null;
      // OSM had *a* building nearby, but not one containing our coordinates —
      // the outline probably belongs to a neighbour.
      footprintUncertain = osmFootprint !== null && !osmFootprint.containsPoint;
      footprintOsmName = osmFootprint?.osmName ?? null;
      const footprint =
        osmFootprint ??
        approximateFootprint(buildingMeta.lat, buildingMeta.lon);

      const localPoly = footprintToLocalPolygon(footprint);
      polygon = localPoly;

      const inferred = maxInferredFloor(roomInputs);
      const floors = defaultFloorCount(footprint, inferred);
      totalFloors = floors;

      footprintNote = footprintApproximate
        ? null
        : `${floors} ${floors === 1 ? "floor" : "floors"}${footprint.levels ? "" : ", counted from room codes"}. The shape comes from OpenStreetMap.`;

      // === Scene setup ===
      three = THREE;
      scene = new THREE.Scene();
      // Matches the land apron below, so a background never reads as sky.
      scene.background = new THREE.Color(LAND_COLOR);

      const width = canvasContainer.clientWidth;
      const height = canvasContainer.clientHeight;

      camera = new THREE.PerspectiveCamera(FOV_DEG, width / height, 0.1, 6000);
      const radius = Math.max(localPoly.widthMeters, localPoly.depthMeters);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      canvasContainer.appendChild(renderer.domElement);

      labelRenderer = new CSS2DMod.CSS2DRenderer();
      labelRenderer.setSize(width, height);
      labelRenderer.domElement.style.position = "absolute";
      labelRenderer.domElement.style.top = "0";
      labelRenderer.domElement.style.left = "0";
      labelRenderer.domElement.style.pointerEvents = "none";
      labelContainer.appendChild(labelRenderer.domElement);

      controls = new OrbitMod.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 4;
      // Pitch cap: steeper than this and the horizon shows above the ground.
      controls.maxPolarAngle = (MAX_PITCH_DEG * Math.PI) / 180;
      controls.addEventListener("start", () => {
        userMovedCamera = true;
        cameraTween = null;
      });
      measurePadding();
      frameBuilding(false);

      // === Lighting ===
      const ambient = new THREE.AmbientLight(0xffffff, 0.9);
      scene.add(ambient);
      const dir = new THREE.DirectionalLight(0xffffff, 1.2);
      dir.position.set(radius, radius * 2.5, radius * 0.6);
      dir.castShadow = true;
      scene.add(dir);
      const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f74, 0.5);
      scene.add(hemi);

      // === Ground ===
      // Sized to comfortably contain the building plus context. The basemap
      // texture (loaded async below) will be cropped to this exact half-extent
      // so its pixels land 1:1 with world meters.
      const groundHalf = Math.max(150, radius * 3);
      // Unlit: lighting the tiles greyed them into a blue-grey haze.
      const groundMat = new THREE.MeshBasicMaterial({ color: LAND_COLOR });
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(groundHalf * 2, groundHalf * 2),
        groundMat,
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      scene.add(ground);
      // Land apron far past the tiles: with the pitch capped the view never
      // reaches the horizon, so the edge of the basemap shows plain land
      // instead of grey sky.
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(8000, 8000),
        new THREE.MeshBasicMaterial({ color: LAND_COLOR }),
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = -0.05;
      scene.add(apron);

      const neighborMaterials = [NEIGHBOR_ROOF_COLOR, NEIGHBOR_WALL_COLOR].map(
        (color) => new THREE.MeshBasicMaterial({ color }),
      );
      disposers.push(() => {
        for (const material of neighborMaterials) material.dispose();
      });

      // Asynchronously upgrade the ground with an OSM-based street map. We
      // don't await this — the viewer should be usable while tiles are loading.
      // CRITICAL: center on the *polygon's* centroid (not on whatever lat/lon
      // is in app_data.json), otherwise the basemap drifts a few meters
      // relative to the 3D shape because app_data points usually aren't the
      // true geometric center of the OSM building.
      let basemapTexture: any = null;
      void fetchBasemap({
        centerLat: localPoly.centerLat,
        centerLon: localPoly.centerLon,
        radiusMeters: groundHalf,
        theme: dark ? "dark" : "light",
      })
        .then((basemap) => {
          if (!basemap || !scene) return;
          basemapTexture = new THREE.CanvasTexture(basemap.canvas);
          // Canvas image origin is top-left (north). After the plane's
          // -π/2 X rotation, plane local +Y maps to world -Z (north). With
          // flipY=false, UV v=0 samples canvas y=0 (north) and lands at the
          // plane's bottom edge → world +Z (south)... but we want north at
          // -Z. The default flipY=true flips it back the way we want.
          basemapTexture.colorSpace = THREE.SRGBColorSpace;
          basemapTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
          // Replace the geometry to match the basemap's *true* pixel-aligned
          // extents (which can be ±1 px off the requested radius).
          ground.geometry.dispose();
          ground.geometry = new THREE.PlaneGeometry(
            basemap.halfWidthMeters * 2,
            basemap.halfDepthMeters * 2,
          );
          groundMat.color.setHex(0xffffff);
          groundMat.map = basemapTexture;
          groundMat.needsUpdate = true;
          for (const neighbor of basemap.neighbors) {
            if (touchesBuilding(neighbor.ring, localPoly.points)) continue;
            const outline = new THREE.Shape(
              neighbor.ring.map(({ x, y }) => new THREE.Vector2(x, y)),
            );
            const geometry = new THREE.ExtrudeGeometry(outline, {
              depth: neighbor.heightMeters,
              bevelEnabled: false,
            });
            geometry.rotateX(-Math.PI / 2);
            scene.add(new THREE.Mesh(geometry, neighborMaterials));
            disposers.push(() => geometry.dispose());
          }
        })
        .catch((err) => {
          console.warn("Basemap load failed", err);
        });

      // === Building shape ===
      const shape = new THREE.Shape();
      const pts = localPoly.points;
      if (pts.length === 0) {
        errorMsg = "Building footprint is empty.";
        loading = false;
        return;
      }
      shape.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i]!;
        shape.lineTo(p.x, p.y);
      }

      // One solid block per storey, a little shorter than the floor height,
      // so "All floors" reads as stacked floors instead of one see-through
      // box. Markers draw over the blocks (depthTest off), so solid walls never
      // hide a room.
      const blockGeom = new THREE.ExtrudeGeometry(shape, {
        depth: FLOOR_HEIGHT - FLOOR_GAP,
        bevelEnabled: false,
      });
      blockGeom.rotateX(-Math.PI / 2);
      const outlineGeom = new THREE.EdgesGeometry(blockGeom);
      floorGroups = [];
      cssLabels = [];
      labelProjection = new THREE.Vector3();
      for (let f = 1; f <= floors; f++) {
        const block = new THREE.Mesh(
          blockGeom,
          // Top and walls; flat colors, like the rest of the map.
          [ROOF_COLOR, WALL_COLOR].map(
            (color) =>
              new THREE.MeshBasicMaterial({
                color,
                // Pushed back a hair so the outline wins the depth test.
                polygonOffset: true,
                polygonOffsetFactor: 1,
                polygonOffsetUnits: 1,
              }),
          ),
        );
        block.position.y = (f - 1) * FLOOR_HEIGHT;
        const outline = new THREE.LineSegments(
          outlineGeom,
          new THREE.LineBasicMaterial({
            color: LINE_COLOR,
            transparent: true,
            opacity: 0.9,
          }),
        );
        outline.position.y = block.position.y;

        const group = new THREE.Group();
        group.add(block);
        group.add(outline);

        scene.add(group);
        floorGroups.push({ floor: f, group, block, outline });
      }

      // === Room markers ===
      // Sized to the building so they stay visible once the whole footprint
      // is framed (a fixed 0.55 m pin was a few pixels on a big building).
      const markerR = Math.min(1.6, Math.max(0.45, radius * 0.009));
      roomMeshes = [];
      const stableRooms = placements;
      for (const placement of stableRooms) {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(markerR, markerR, 0.4, 24),
          new THREE.MeshBasicMaterial({
            color: ROOM_COLOR,
            depthTest: false,
            // The storeys sit in the transparent pass (their opacity fades);
            // markers must too, or the blocks paint over them.
            transparent: true,
          }),
        );
        cyl.renderOrder = 10;
        cyl.position.set(
          placement.x,
          (placement.floor - 1) * FLOOR_HEIGHT + 0.95,
          // Local +Y is north; the polygon's `-π/2` X-rotation puts north at
          // world -Z, so we negate here to keep cylinders aligned with the
          // shape (and with the OSM basemap's north).
          -placement.y,
        );
        cyl.userData.roomCode = placement.code;
        cyl.userData.floor = placement.floor;
        cyl.castShadow = true;
        cyl.receiveShadow = false;
        scene.add(cyl);

        const labelEl = document.createElement("div");
        labelEl.className = "viewer-room-label";
        labelEl.textContent = placement.code;
        const labelObj = new CSS2DMod.CSS2DObject(labelEl);
        labelObj.position.set(0, 0.9, 0);
        // Bottom-centre on the marker: the chip sits just above its pin
        // instead of covering it.
        labelObj.center.set(0.5, 1);
        cyl.add(labelObj);
        cssLabels.push({
          obj: labelObj,
          el: labelEl,
          priority: 1,
          code: placement.code,
          w: 0,
          h: 0,
        });

        roomMeshes.push({ mesh: cyl, placement, baseColor: ROOM_COLOR });
      }
      pickTargets = roomMeshes.map((rm) => rm.mesh);

      // === Drag controls (editor mode) ===
      // Built once and toggled via .enabled so we don't tear down meshes when
      // entering/leaving edit mode.
      dragControls = new DragMod.DragControls(
        roomMeshes.map((rm) => rm.mesh),
        camera,
        renderer.domElement,
      );
      dragControls.enabled = false;
      // Track per-drag state so we can lock Y to the floor's slab plane.
      let dragOriginY = 0;
      let dragCode: string | null = null;
      let dragFloor: number | null = null;
      dragControls.addEventListener("dragstart", (e: any) => {
        controls.enabled = false;
        const code = e.object?.userData?.roomCode as string | undefined;
        const floor = e.object?.userData?.floor as number | undefined;
        dragCode = code ?? null;
        dragFloor = floor ?? null;
        dragOriginY = e.object.position.y;
        if (code) activeRoomCode = code;
      });
      dragControls.addEventListener("drag", (e: any) => {
        // Lock Y so the marker can't fly off the floor it belongs to.
        e.object.position.y = dragOriginY;
      });
      dragControls.addEventListener("dragend", (e: any) => {
        controls.enabled = true;
        if (!dragCode || dragFloor === null) return;
        const next = {
          floor: dragFloor,
          x: e.object.position.x,
          // World Z grows southward; our placement.y is local-north meters,
          // so flip the sign on the way in.
          y: -e.object.position.z,
        };
        const previous = placementForRoom(dragCode);
        if (!previous) {
          dragCode = null;
          dragFloor = null;
          return;
        }
        if (samePosition(previous, next)) {
          setPendingPosition(dragCode, null);
        } else {
          void autosaveRoomPosition(dragCode, next, previous);
        }
        dragCode = null;
        dragFloor = null;
      });

      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2();

      onPointerMoveBound = (e: PointerEvent) => {
        if (!canvasContainer) return;
        const rect = canvasContainer.getBoundingClientRect();
        pointerNDC = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
        };
        pointerMoved = true;
      };
      onPointerLeaveBound = () => {
        // Without this the pointer stays "over" the last spot forever, so the
        // hover highlight sticks and the render loop keeps raycasting.
        pointerNDC = null;
        hoveredRoomCode = null;
      };
      onClickBound = () => {
        if (!pointerNDC || !raycaster || !camera || !scene) return;
        pointer.set(pointerNDC.x, pointerNDC.y);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pickTargets, false);
        if (hits.length > 0) {
          const hit = hits[0]!.object;
          const code = hit.userData.roomCode as string | undefined;
          const floor = hit.userData.floor as number | undefined;
          if (code) {
            toggleRoom(code, floor ?? 1);
          }
        } else {
          activeRoomCode = null;
        }
      };
      renderer.domElement.addEventListener("pointermove", onPointerMoveBound);
      renderer.domElement.addEventListener("pointerleave", onPointerLeaveBound);
      renderer.domElement.addEventListener("click", onClickBound);

      // === Cleanup registration ===
      disposers.push(() => {
        renderer.domElement.removeEventListener(
          "pointermove",
          onPointerMoveBound!,
        );
        renderer.domElement.removeEventListener(
          "pointerleave",
          onPointerLeaveBound!,
        );
        renderer.domElement.removeEventListener("click", onClickBound!);
      });
      disposers.push(() => {
        dragControls?.dispose?.();
      });
      disposers.push(() => {
        for (const rm of roomMeshes) {
          rm.mesh.geometry.dispose();
          rm.mesh.material.dispose();
        }
        blockGeom.dispose();
        outlineGeom.dispose();
        ground.geometry.dispose();
        (ground.material as any).dispose();
        apron.geometry.dispose();
        apron.material.dispose();
        if (basemapTexture) basemapTexture.dispose();
        for (const fg of floorGroups) {
            // Geometry is shared across storeys and disposed above.
          fg.group.traverse((obj: any) => {
            for (const material of [obj.material].flat()) material?.dispose();
          });
        }
        renderer.dispose();
      });

      // === Resize observer ===
      resizeObs = new ResizeObserver(() => {
        if (!canvasContainer || !renderer || !camera || !labelRenderer) return;
        const w = canvasContainer.clientWidth;
        const h = canvasContainer.clientHeight;
        if (w === 0 || h === 0) return;
        renderer.setSize(w, h);
        labelRenderer.setSize(w, h);
        camera.aspect = w / h;
        measurePadding();
      });
      resizeObs.observe(canvasContainer);

      const animate = () => {
        if (cameraTween) stepCameraTween();
        // OrbitControls.update() reports whether the camera actually moved.
        const cameraMoved = controls?.update() === true;
        // Unchanged values don't re-render the compass.
        cameraBearing = (-controls.getAzimuthalAngle() * 180) / Math.PI;
        // Hover detection — only when something changed. It used to raycast
        // every frame forever, because pointerNDC stayed set after the first
        // pointermove and was never cleared.
        if ((pointerMoved || cameraMoved) && pointerNDC && raycaster && camera) {
          pointerMoved = false;
          pointer.set(pointerNDC.x, pointerNDC.y);
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(pickTargets, false);
          hoveredRoomCode =
            hits.length > 0
              ? ((hits[0]!.object.userData.roomCode as string | undefined) ??
                null)
              : null;
        }
        renderer.render(scene, camera);
        labelRenderer.render(scene, camera);
        // Must run after labelRenderer.render(): it rewrites every label's
        // inline `display` each frame, so culling before it would be undone.
        cullOverlappingLabels();
        frameId = requestAnimationFrame(animate);
      };

      loading = false;

      // Apply initial room/edit from store
      if (building3DStore.initialRoomCode) {
        const targetCode = building3DStore.initialRoomCode;
        activeRoomCode = targetCode;
        const roomPlacement = placements.find((p) => p.code === targetCode);
        if (roomPlacement) {
          selectedFloor = roomPlacement.floor;
        }
      }
      if (building3DStore.initialEditMode && adminAuthStore.canPublish) {
        editMode = true;
      }

      animate();
    } catch (err) {
      console.error("Building3DViewer init failed", err);
      errorMsg = "Couldn't load the 3D viewer.";
      loading = false;
    }
  }

  /**
   * Hide labels that would land on top of one another. Without this every room
   * gets a label at all times, so a building with a few dozen rooms renders an
   * illegible pile (Physical Sciences: 38 labels, 101 overlapping pairs).
   *
   * Nearest-to-camera wins the space, floor markers outrank room pins, and the
   * active/hovered room always survives so selecting from the sidebar can never
   * point at a hidden label.
   *
   * ponytail: O(n²) sweep against already-placed boxes. Fine for the tens of
   * rooms a building has; swap in a grid index if a building ever has hundreds.
   */
  function cullOverlappingLabels() {
    if (!camera || !canvasContainer || !labelProjection) return;
    const width = canvasContainer.clientWidth;
    const height = canvasContainer.clientHeight;
    if (width === 0 || height === 0) return;

    const onScreen: Array<(typeof cssLabels)[number]> = [];
    const boxes: LabelBox[] = [];

    for (const entry of cssLabels) {
      // CSS2DRenderer already hid it: off-screen, or on a filtered-out floor.
      if (entry.el.style.display === "none") continue;
      const focused =
        entry.code !== null &&
        (entry.code === activeRoomCode || entry.code === hoveredRoomCode);
      entry.el.classList.toggle("is-active", entry.code === activeRoomCode);
      // A chip sits above its dot; the chosen room's name hangs under its pin.
      entry.obj.center.y = entry.code === activeRoomCode ? 0 : 1;
      // With a room chosen its pin is the only name, over plain dots.
      if (
        !isRoomLabelShown({
          floor: entry.obj.parent?.userData.floor ?? 0,
          selectedFloor,
          focused,
        }) ||
        (activeRoomCode !== null && !focused)
      ) {
        entry.el.style.display = "none";
        continue;
      }
      // Its text never changes, but the chosen room's label is a pin.
      if (entry.w === 0 || entry.code === activeRoomCode) {
        entry.w = entry.el.offsetWidth;
        entry.h = entry.el.offsetHeight;
      }
      labelProjection.setFromMatrixPosition(entry.obj.matrixWorld);
      const depth = labelProjection.distanceTo(camera.position);
      labelProjection.project(camera);
      onScreen.push(entry);
      boxes.push({
        // Box centre, honouring each label's anchor (`CSS2DObject.center`).
        x:
          (labelProjection.x * 0.5 + 0.5) * width +
          (0.5 - entry.obj.center.x) * entry.w,
        y:
          (-labelProjection.y * 0.5 + 0.5) * height +
          (entry.obj.center.y - 0.5) * entry.h,
        // A few px of breathing room so kept labels never touch.
        width: entry.w + LABEL_GAP_PX,
        height: entry.h + LABEL_GAP_PX,
        rank: focused ? -1 : entry.priority,
        depth,
      });
    }

    const keep = new Set(pickNonOverlappingLabels(boxes));
    for (let i = 0; i < onScreen.length; i++) {
      if (!keep.has(i)) onScreen[i]!.el.style.display = "none";
    }
  }

  /** Tiles carry this building too; only the others stand as grey blocks. */
  function touchesBuilding(
    ring: { x: number; y: number }[],
    own: { x: number; y: number }[],
  ) {
    return (
      ring.some((point) => pointInPolygon(point, own)) ||
      own.some((point) => pointInPolygon(point, ring))
    );
  }

  const LABEL_GAP_PX = 6;

  /**
   * How much of the stage the mobile sheet covers, applied the way MapLibre
   * applies `padding`: the projection centre shifts up into the visible strip
   * (`setViewOffset`), so the building sits in the middle of what the user can
   * see instead of behind the sheet.
   */
  function measurePadding() {
    if (!stageEl) return;
    const sheet = mobile.current
      ? viewerFrameEl?.querySelector<HTMLElement>(".bottom-sheet")
      : null;
    const stage = stageEl.getBoundingClientRect();
    padBottom = sheet
      ? Math.max(
          0,
          Math.min(
            stage.height,
            Math.round(stage.bottom - sheet.getBoundingClientRect().top),
          ),
        )
      : 0;
    const card = viewerFrameEl?.querySelector<HTMLElement>(".card");
    padLeft = card ? card.offsetLeft + card.offsetWidth : 0;
    if (!camera || !canvasContainer) return;
    const w = canvasContainer.clientWidth;
    const h = canvasContainer.clientHeight;
    if (w === 0 || h === 0) return;
    if (padBottom > 0 || padLeft > 0)
      camera.setViewOffset(w, h, -padLeft / 2, padBottom / 2, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (!userMovedCamera && !cameraTween) frameBuilding(false);
  }

  /** Where the camera sits to frame the whole building, MapLibre `fitBounds`-style. */
  function framedCamera(azimuth: number) {
    if (!polygon || !canvasContainer || !three) return null;
    const height = totalFloors * FLOOR_HEIGHT;
    const distance = cameraFitDistance({
      radius:
        0.5 * Math.hypot(polygon.widthMeters, polygon.depthMeters, height),
      fovDeg: FOV_DEG,
      width: canvasContainer.clientWidth - padLeft,
      height: canvasContainer.clientHeight,
      padBottom,
      fill: FIT_FILL,
    });
    const target = new three.Vector3(0, height * 0.4, 0);
    const pitch = (DEFAULT_PITCH_DEG * Math.PI) / 180;
    const pos = new three.Vector3().setFromSphericalCoords(
      distance,
      pitch,
      azimuth,
    );
    return { pos: pos.add(target), target, distance };
  }

  function frameBuilding(animated = true) {
    if (!camera || !controls) return;
    const framed = framedCamera(Math.PI / 4);
    if (!framed) return;
    controls.maxDistance = framed.distance * 2.5;
    moveCamera(framed.pos, framed.target, animated ? 450 : 0);
  }

  function moveCamera(toPos: any, toTarget: any, ms: number) {
    if (!camera || !controls) return;
    if (ms === 0 || reducedMotion.current) {
      cameraTween = null;
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      controls.update();
      return;
    }
    cameraTween = {
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      start: performance.now(),
      ms,
    };
  }

  function stepCameraTween() {
    if (!cameraTween) return;
    const t = Math.min(1, (performance.now() - cameraTween.start) / cameraTween.ms);
    const eased = 1 - (1 - t) ** 3;
    camera.position.lerpVectors(cameraTween.fromPos, cameraTween.toPos, eased);
    controls.target.lerpVectors(
      cameraTween.fromTarget,
      cameraTween.toTarget,
      eased,
    );
    if (t === 1) cameraTween = null;
  }

  /** Same map controls as the campus map, driving the orbit camera. */
  const cameraController: MapControlsController = {
    get bearing() {
      return cameraBearing;
    },
    resetNorth() {
      if (!camera || !controls || !three) return;
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new three.Spherical().setFromVector3(offset);
      spherical.theta = 0;
      const pos = new three.Vector3()
        .setFromSpherical(spherical)
        .add(controls.target);
      moveCamera(pos, controls.target.clone(), 400);
    },
    zoomBy(delta) {
      if (!camera || !controls) return;
      userMovedCamera = true;
      const offset = camera.position.clone().sub(controls.target);
      const distance = Math.min(
        controls.maxDistance,
        Math.max(controls.minDistance, offset.length() / 1.6 ** delta),
      );
      const pos = offset.setLength(distance).add(controls.target);
      moveCamera(pos, controls.target.clone(), 200);
    },
    recenter() {
      userMovedCamera = false;
      frameBuilding();
    },
    exitTo2D: close,
  };

  // The sheet changes height by animating `transform`, which no
  // ResizeObserver sees; re-measure when it settles.
  $effect(() => {
    const isMobile = mobile.current;
    void sheetSnap;
    const frame = viewerFrameEl;
    if (!frame) return;
    untrack(measurePadding);
    if (!isMobile) return;
    const onEnd = (e: TransitionEvent) => {
      if ((e.target as Element).classList?.contains("bottom-sheet")) {
        measurePadding();
      }
    };
    frame.addEventListener("transitionend", onEnd);
    const settle = setTimeout(measurePadding, 400);
    return () => {
      frame.removeEventListener("transitionend", onEnd);
      clearTimeout(settle);
    };
  });

  // A room picked on the map scrolls its list row into view.
  $effect(() => {
    const code = activeRoomCode;
    if (!code || !viewerFrameEl) return;
    viewerFrameEl
      .querySelector(`[data-room-code="${CSS.escape(code)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  });

  $effect(() => {
    // Hide rooms not on the selected floor (or show all). A dirty (unsaved)
    // floor change wins over the seeded placement floor so newly-relocated
    // rooms follow the filter.
    const selected = selectedFloor;
    const dirtyMap = dirty;
    // The blocks and dots exist once it has loaded.
    void loading;
    untrack(() => {
      for (const rm of roomMeshes) {
        const effectiveFloor =
          dirtyMap.get(rm.placement.code)?.floor ?? rm.placement.floor;
        // From outside there are no rooms to see yet.
        const visible = effectiveFloor === selected;
        rm.mesh.visible = visible;
      }
      // The open floor lies clear: what is above it lifts away, what is
      // below stays as dark storeys.
      for (const fg of floorGroups) {
        const open = fg.floor === selected;
        fg.group.visible = selected === "all" || fg.floor <= selected;
        const [roof, wall] = fg.block.material;
        roof.color.setHex(open ? OPEN_FLOOR_COLOR : ROOF_COLOR);
        wall.color.setHex(open ? OPEN_WALL_COLOR : WALL_COLOR);
        fg.outline.material.color.setHex(open ? OPEN_LINE_COLOR : LINE_COLOR);
      }
    });
  });

  $effect(() => {
    const code = activeRoomCode;
    const hover = hoveredRoomCode;
    const editing = editMode;
    const dirtyMap = dirty;
    untrack(() => {
      for (const rm of roomMeshes) {
        const isActive = rm.placement.code === code;
        const isHover = rm.placement.code === hover;
        const isDirty = dirtyMap.has(rm.placement.code);
        const targetColor = isActive
          ? ROOM_HIGHLIGHT_COLOR
          : isHover
            ? 0xfb923c
            : editing
              ? isDirty
                ? 0x059669
                : ROOM_EDIT_COLOR
              : rm.baseColor;
        const mat = rm.mesh.material as {
          color: { setHex: (hex: number) => void };
        };
        mat.color.setHex(targetColor);
        const scale = isActive ? 1.4 : isHover ? 1.15 : 1;
        rm.mesh.scale.setScalar(scale);
      }
    });
  });

  // Toggle DragControls when entering / leaving edit mode.
  $effect(() => {
    const enabled = editMode && !saving;
    untrack(() => {
      if (dragControls) dragControls.enabled = enabled;
      if (renderer?.domElement) {
        renderer.domElement.style.cursor = enabled ? "grab" : "";
      }
    });
  });

  function samePosition(a: RoomPositionDraft, b: RoomPositionDraft) {
    return (
      a.floor === b.floor &&
      Math.abs(a.x - b.x) < 1e-4 &&
      Math.abs(a.y - b.y) < 1e-4
    );
  }

  function placementForRoom(code: string): RoomPositionDraft | null {
    const p = placements.find((pl) => pl.code === code);
    return p ? { floor: p.floor, x: p.x, y: p.y } : null;
  }

  function applyRoomPosition(code: string, position: RoomPositionDraft) {
    const target = roomMeshes.find((rm) => rm.placement.code === code);
    if (!target) return;
    target.mesh.position.set(
      position.x,
      (position.floor - 1) * FLOOR_HEIGHT + 0.95,
      -position.y,
    );
    target.mesh.userData.floor = position.floor;
    const chip = target.mesh.children[0]?.element?.querySelector(
      ".viewer-room-label-floor",
    );
    if (chip) chip.textContent = `F${position.floor}`;
  }

  function keepActiveRoomVisible(code: string, position: RoomPositionDraft) {
    if (
      activeRoomCode === code &&
      selectedFloor !== "all" &&
      selectedFloor !== position.floor
    ) {
      selectedFloor = position.floor;
    }
  }

  function setRoomSavingState(
    code: string,
    state: "saving" | "saved" | "failed" | null,
  ) {
    const nextSaving = new Set(savingRoomCodes);
    const nextSaved = new Set(savedRoomCodes);
    const nextFailed = new Set(failedRoomCodes);

    nextSaving.delete(code);
    nextSaved.delete(code);
    nextFailed.delete(code);

    if (state === "saving") nextSaving.add(code);
    if (state === "saved") nextSaved.add(code);
    if (state === "failed") nextFailed.add(code);

    savingRoomCodes = nextSaving;
    savedRoomCodes = nextSaved;
    failedRoomCodes = nextFailed;

    if (state === "saved") {
      setTimeout(() => {
        const current = new Set(savedRoomCodes);
        current.delete(code);
        savedRoomCodes = current;
      }, 1800);
    }
  }

  function setPendingPosition(
    code: string,
    position: RoomPositionDraft | null,
  ) {
    const nextDirty = new Map(dirty);
    if (position) {
      nextDirty.set(code, position);
    } else {
      nextDirty.delete(code);
    }
    dirty = nextDirty;
  }

  /**
   * Move a room to a different floor (editor-only). The change is autosaved
   * through the versioned room admin endpoint, matching map pin editing.
   */
  function changeRoomFloor(code: string, nextFloor: number) {
    if (!editMode || savingRoomCodes.has(code)) return;
    const f = Math.max(1, Math.min(totalFloors, Math.floor(nextFloor)));
    const previous = placementForRoom(code);
    if (!previous) return;
    const target = roomMeshes.find((rm) => rm.placement.code === code);
    if (!target) return;
    const next = {
      floor: f,
      x: target.mesh.position.x,
      // World Z grows southward; convert back to local-north meters.
      y: -target.mesh.position.z,
    };
    if (samePosition(previous, next)) return;
    applyRoomPosition(code, next);
    void autosaveRoomPosition(code, next, previous);
    // If the user is filtering to a single floor, follow the room.
    if (selectedFloor !== "all") selectedFloor = f;
  }

  function replaceBuildingRoom(room: RoomData) {
    buildingRooms = buildingRooms.map((candidate) =>
      candidate.id === room.id ? room : candidate,
    );
  }

  async function refreshSavedPositionsFromServer() {
    const res = await fetch(
      `/api/positions?building=${encodeURIComponent(name)}`,
      {
        credentials: "same-origin",
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      positions?: Array<{
        roomCode: string;
        floor: number;
        x: number;
        y: number;
      }>;
    };
    const map = new Map<string, RoomPositionDraft>();
    for (const p of data.positions ?? []) {
      map.set(p.roomCode, { floor: p.floor, x: p.x, y: p.y });
    }
    savedOverrides = map;
    return map;
  }

  /**
   * Accept one inferred position into `room_positions`. It goes through the
   * same versioned endpoint as a drag, tagged `source: "inferred"` so the
   * server refuses to overwrite anything a human placed.
   */
  async function acceptSuggestion(code: string, placement: InferredPlacement) {
    const next = {
      floor: placement.floor,
      x: placement.posX,
      y: placement.posY,
    };
    await autosaveRoomPosition(code, next, next, "inferred");
  }

  async function acceptAllSuggestions() {
    if (acceptingSuggestions) return;
    acceptingSuggestions = true;
    // Snapshot: `suggestions` shrinks as each save lands in savedOverrides.
    const entries = [...suggestions];
    for (const [code, placement] of entries) {
      await acceptSuggestion(code, placement);
    }
    const saved = entries.filter(([code]) => savedOverrides.has(code)).length;
    acceptingSuggestions = false;
    editorStatus = {
      type: saved === entries.length ? "success" : "error",
      message: `Saved ${saved} of ${entries.length} suggested positions.`,
    };
  }

  async function autosaveRoomPosition(
    roomCode: string,
    next: RoomPositionDraft,
    previous: RoomPositionDraft,
    source: "manual" | "inferred" = "manual",
  ) {
    const room = buildingRooms.find((candidate) => candidate.code === roomCode);
    if (!room) return;

    setPendingPosition(roomCode, next);
    setRoomSavingState(roomCode, "saving");
    editorStatus = {
      type: "info",
      message: `Saving ${roomCode}…`,
    };

    try {
      const res = await fetch(`/api/admin/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          version: room.version,
          position: {
            floor: next.floor,
            posX: String(next.x),
            posY: String(next.y),
            source,
          },
        }),
      });
      const data = (await res
        .json()
        .catch(() => ({}))) as RoomPositionPatchResponse;

      if (res.status === 401) {
        applyRoomPosition(roomCode, previous);
        keepActiveRoomVisible(roomCode, previous);
        setPendingPosition(roomCode, null);
        setRoomSavingState(roomCode, "failed");
        editorStatus = {
          type: "error",
          message: "Session expired. Please log in again.",
        };
        adminAuthStore.isLoggedIn = false;
        return;
      }

      if (!res.ok) {
        if (res.status === 409 && data.latest) {
          replaceBuildingRoom(data.latest);
          const latestPositions = await refreshSavedPositionsFromServer().catch(
            () => null,
          );
          const restoredPosition = latestPositions?.get(roomCode) ?? previous;
          applyRoomPosition(roomCode, restoredPosition);
          keepActiveRoomVisible(roomCode, restoredPosition);
          setPendingPosition(roomCode, null);
          setRoomSavingState(roomCode, "failed");
          editorStatus = {
            type: "error",
            message:
              data.code === "manual_position"
                ? `${roomCode} wasn't saved because an editor already placed this room by hand.`
                : `${roomCode} wasn't saved because the server has newer data.`,
          };
          return;
        }

        applyRoomPosition(roomCode, previous);
        keepActiveRoomVisible(roomCode, previous);
        setPendingPosition(roomCode, null);
        setRoomSavingState(roomCode, "failed");
        editorStatus = {
          type: "error",
          message: `${roomCode} failed to save. ${data.error ?? `The server returned ${res.status}.`}`,
        };
        return;
      }

      if (!data.room) {
        applyRoomPosition(roomCode, previous);
        keepActiveRoomVisible(roomCode, previous);
        setPendingPosition(roomCode, null);
        setRoomSavingState(roomCode, "failed");
        editorStatus = {
          type: "error",
          message: `${roomCode} failed to save.`,
        };
        return;
      }

      replaceBuildingRoom(data.room);
      const nextSaved = new Map(savedOverrides);
      nextSaved.set(roomCode, next);
      savedOverrides = nextSaved;
      setPendingPosition(roomCode, null);
      setRoomSavingState(roomCode, "saved");
      editorStatus = {
        type: "success",
        message: `${roomCode} saved.`,
      };
    } catch {
      applyRoomPosition(roomCode, previous);
      keepActiveRoomVisible(roomCode, previous);
      setPendingPosition(roomCode, null);
      setRoomSavingState(roomCode, "failed");
      editorStatus = {
        type: "error",
        message: `Network error while saving ${roomCode}.`,
      };
    }
  }

  // `buildings` is empty until the campus dataset arrives, so calling init()
  // straight from onMount made a deep link (`/building/<slug>/?3d=1`, which
  // opens the viewer during bootstrap) dead-end on a false "no coordinates
  // yet" error that never retried. Wait for this building's record instead.
  $effect(() => {
    const meta = buildingMeta;
    const ready = appData().loaded;
    untrack(() => {
      if (initStarted) return;
      if (meta) {
        initStarted = true;
        void init();
        return;
      }
      // Only give up once the dataset is in and the building still isn't there.
      if (ready && buildings.length > 0) {
        initStarted = true;
        errorMsg = "This building isn't in the campus data yet.";
        loading = false;
      }
    });
  });

  onMount(() => {
    const offProvider = onBasemapProviderChange(
      (next) => (basemapProvider = next),
    );
    return () => {
      offProvider();
      if (frameId !== null) cancelAnimationFrame(frameId);
      resizeObs?.disconnect();
      for (const dispose of disposers) {
        try {
          dispose();
        } catch (e) {
          console.warn("3D dispose error", e);
        }
      }
      if (renderer?.domElement?.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      if (labelRenderer?.domElement?.parentNode) {
        labelRenderer.domElement.parentNode.removeChild(
          labelRenderer.domElement,
        );
      }
      scene = null;
      camera = null;
      renderer = null;
      labelRenderer = null;
      controls = null;
      dragControls = null;
      raycaster = null;
      pointer = null;
      roomMeshes = [];
      floorGroups = [];
      pickTargets = [];
      cssLabels = [];
      labelProjection = null;
      disposers = [];
    };
  });

  const roomsHere = $derived(
    activeRoomMeta
      ? [floorName(activeRoomFloor), name].filter(Boolean).join(", ")
      : selectedFloor === "all"
        ? footprintApproximate || footprintUncertain
          ? "3D view"
          : mobile.current
            ? "3D view. Drag to turn, pinch to zoom"
            : "3D view. Drag to turn, scroll to zoom"
        : `${floorName(selectedFloor)}, ${visibleRooms.length} ${visibleRooms.length === 1 ? "room" : "rooms"}`,
  );

  const activeRoomMeta = $derived(
    activeRoomCode
      ? (buildingRooms.find((r) => r.code === activeRoomCode) ?? null)
      : null,
  );

  // Resolve the floor we should *display* for the active room: dirty wins,
  // then committed placements, then "?".
  const activeRoomFloor = $derived.by(() => {
    if (!activeRoomCode) return null;
    const d = dirty.get(activeRoomCode);
    if (d) return d.floor;
    const p = placements.find((pl) => pl.code === activeRoomCode);
    return p?.floor ?? null;
  });
</script>

{#snippet panel()}
  <PanelHeader
    title={activeRoomMeta?.code ?? name}
    detail={roomsHere}
    onback={activeRoomMeta
      ? () => (activeRoomCode = null)
      : mobile.current
        ? undefined
        : close}
    onclose={close}
  />
  {#if activeRoomMeta}
    {@const status = statusOf(activeRoomMeta.code)}
    <ul>
      {#if status}
        <Row title={status}>
          {#snippet icon()}<DesignIcon name="clock" size={22} />{/snippet}
        </Row>
      {/if}
      {#if activeRoomMeta.divisionName || activeRoomMeta.collegeName}
        <Row
          title={activeRoomMeta.divisionName ?? activeRoomMeta.collegeName ?? ""}
          detail={activeRoomMeta.divisionName
            ? (activeRoomMeta.collegeName ?? undefined)
            : undefined}
        >
          {#snippet icon()}<DesignIcon name="office" size={22} />{/snippet}
        </Row>
      {/if}
    </ul>
    <div class="pair">
      <Button onclick={() => openRoom(activeRoomMeta.code)}>
        {#snippet icon()}<DesignIcon name="class" />{/snippet}
        Open room
      </Button>
      <Button
        kind="secondary"
        onclick={() => directionsToRoom(activeRoomMeta.code)}
      >
        {#snippet icon()}<DesignIcon name="directions" />{/snippet}
        Directions
      </Button>
    </div>
  {:else if errorMsg}
    <Notice icon="info" title={errorMsg} />
  {:else if loading}
    <p role="status">Loading the building’s shape…</p>
  {:else}
    {#if selectedFloor === "all" && (footprintApproximate || footprintUncertain)}
      <Notice
        icon="info"
        title={footprintApproximate
          ? "This isn’t the real shape yet"
          : "This may be the building next to it"}
        detail={footprintApproximate
          ? "OpenStreetMap doesn’t have this building, so we show a plain box."
          : `The closest shape in OpenStreetMap${footprintOsmName ? ` is “${footprintOsmName}” and` : ""} doesn’t cover this building’s spot.`}
      />
    {:else if selectedFloor === "all" && placements.length > 0}
      <p class="ask">Pick a floor to see its rooms</p>
    {/if}
    <div class="floors" role="group" aria-label="Floor">
      <Chip
        active={selectedFloor === "all"}
        onclick={() => (selectedFloor = "all")}
      >
        Whole building
      </Chip>
      {#each Array.from({ length: totalFloors }, (_, i) => i + 1) as floor (floor)}
        <Chip
          active={selectedFloor === floor}
          aria-label={`${ordinal(floor)} floor`}
          onclick={() => (selectedFloor = floor)}
        >
          {ordinal(floor)}
        </Chip>
      {/each}
    </div>
    {#if selectedFloor === "all" && (footprintApproximate || footprintUncertain) && buildingMeta}
      <Button
        kind="secondary"
        href={`https://www.openstreetmap.org/edit#map=19/${buildingMeta.lat}/${buildingMeta.lon}`}
        target="_blank"
      >
        {#snippet icon()}<DesignIcon name="external" />{/snippet}
        Fix it in OpenStreetMap
      </Button>
    {/if}
    {#if selectedFloor !== "all"}
      <ul class="rooms" aria-label="Rooms">
        {#each visibleRooms as room (room.code)}
          <Row
            title={room.code}
            detail={savingRoomCodes.has(room.code)
              ? "Saving"
              : failedRoomCodes.has(room.code)
                ? "Couldn’t save"
                : savedRoomCodes.has(room.code)
                  ? "Saved"
                  : (statusOf(room.code) ?? undefined)}
          >
            {#snippet trailing()}
              <Button
                kind="soft"
                size="small"
                data-room-code={room.code}
                aria-label={`Show ${room.code}`}
                onmouseenter={() => (hoveredRoomCode = room.code)}
                onmouseleave={() => (hoveredRoomCode = null)}
                onclick={() =>
                  toggleRoom(
                    room.code,
                    dirty.get(room.code)?.floor ?? room.floor,
                  )}
              >
                Show
              </Button>
            {/snippet}
          </Row>
        {:else}
          <li><p>We don’t know any rooms on this floor yet.</p></li>
        {/each}
      </ul>
      {#if visibleRooms.length > 0}<p>Room spots are approximate.</p>{/if}
    {:else if footprintNote}
      <p>{footprintNote}</p>
    {/if}
  {/if}
  {#if adminAuthStore.canPublish && !loading && !errorMsg}
    {@render editor()}
  {/if}
{/snippet}

{#snippet editor()}
  <section class="editor">
    <Button
      kind="secondary"
      aria-pressed={editMode}
      onclick={() => (editMode = !editMode)}
    >
      {#snippet icon()}<DesignIcon name="edit" />{/snippet}
      {editMode ? "Editing positions" : "Edit positions"}
    </Button>
    {#if editMode}
      {#if activeRoomMeta && activeRoomFloor !== null}
        <label>
          Floor of {activeRoomMeta.code}
          <select
            value={activeRoomFloor}
            onchange={(e) =>
              changeRoomFloor(
                activeRoomMeta.code,
                Number.parseInt(e.currentTarget.value, 10),
              )}
          >
            {#each Array.from({ length: totalFloors }, (_, i) => i + 1) as f (f)}
              <option value={f}>{ordinal(f)}</option>
            {/each}
          </select>
        </label>
      {/if}
      <p>
        Pick a floor, then drag a room or change its floor. Each move saves by
        itself.
      </p>
      {#if suggestions.size > 0}
        <p>
          {suggestions.size} more {suggestions.size === 1
            ? "room"
            : "rooms"} can be placed from the room code. The floor is read from
          the code or directions; the spot is a guess, so check each one.
        </p>
        <Button
          kind="soft"
          size="small"
          disabled={acceptingSuggestions}
          onclick={acceptAllSuggestions}
        >
          {acceptingSuggestions ? "Saving…" : `Save all ${suggestions.size}`}
        </Button>
        <ul>
          {#each [...suggestions] as [code, placement] (code)}
            <Row
              title={`${code}, ${ordinal(placement.floor)} floor`}
              detail={`${placement.confidence} confidence. ${placement.reason}`}
            >
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label={`Save ${code}`}
                  disabled={acceptingSuggestions || savingRoomCodes.has(code)}
                  onclick={() => acceptSuggestion(code, placement)}
                >
                  Save
                </Button>
              {/snippet}
            </Row>
          {/each}
        </ul>
      {/if}
      {#if editorStatus}
        <p role="status" class:error={editorStatus.type === "error"}>
          {editorStatus.message}
        </p>
      {/if}
    {/if}
  </section>
{/snippet}

<svelte:window onkeydown={handleKeydown} />

<div
  bind:this={viewerFrameEl}
  class="viewer"
  role="dialog"
  aria-modal="true"
  aria-label={`3D view of ${name}`}
  tabindex="-1"
  transition:fade={overlayFade(reducedMotion.current)}
>
  <div
    class="stage"
    bind:this={stageEl}
    style:--viewer-pad-bottom="{padBottom}px"
  >
    <div bind:this={canvasContainer} class="layer"></div>
    <div bind:this={labelContainer} class="layer labels"></div>

    {#if mobile.current}
      <button type="button" class="back" aria-label="Back" onclick={close}>
        <DesignIcon name="back" size={22} />
      </button>
    {/if}
    {#if !loading && !errorMsg}
      <div class="controls">
        <MapControlsStack controller={cameraController} />
      </div>
    {/if}

    <!-- Compact, MapLibre-style: the OSM credit stays visible, the rest
         opens from the (i) button instead of a wide box over the map. -->
    <div class="credit">
      <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noreferrer"
        >© OpenStreetMap contributors</a
      >
      {#if attributionOpen}
        {#if basemapProvider === "maptiler"}
          <a href={MAPTILER_COPYRIGHT_URL} target="_blank" rel="noreferrer"
            >© MapTiler</a
          >
        {:else if basemapProvider === "openfreemap"}
          <a href="https://openfreemap.org/" target="_blank" rel="noreferrer"
            >© OpenFreeMap</a
          >
        {/if}
        <a href="/faq#3d-models">About these models</a>
      {/if}
      <button
        type="button"
        aria-label="More map data credits"
        aria-expanded={attributionOpen}
        onclick={() => (attributionOpen = !attributionOpen)}
      >
        <Info size={12} aria-hidden="true" />
      </button>
    </div>
  </div>

  {#if mobile.current}
    <!-- Same sheet as the other details; the 3D stage stays live above it.
         Dragging it down past peek closes the viewer. -->
    <BottomSheet
      open
      bind:snap={sheetSnap}
      peekRatio={0.46}
      expandedRatio={0.86}
      bottomInset="var(--mobile-bottom-nav-height, 0px)"
      onDismiss={close}
    >
      <div class="sheet">{@render panel()}</div>
    </BottomSheet>
  {:else}
    <aside class="card">{@render panel()}</aside>
  {/if}
</div>

<style>
  /* Takes the map's place, between the top bar and the bottom tabs. */
  .viewer {
    position: fixed;
    inset: calc(
        var(--staging-banner-height, 0px) + var(--desktop-top-bar-height, 0px)
      )
      0 var(--mobile-bottom-nav-height, 0px);
    z-index: 100;
    background: var(--theme-surface);
    color: var(--theme-text);
    outline: none;
    overflow: hidden;
    pointer-events: auto;
  }

  .stage {
    position: absolute;
    inset: 0;
  }

  .layer {
    position: absolute;
    inset: 0;
  }

  /* CSS2DRenderer z-sorts labels with inline z-indexes; keep that whole
     stack under the controls and the card. */
  .labels {
    z-index: 1;
    pointer-events: none;
  }

  .card,
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .card > :global(*) {
    flex: none;
  }

  .card {
    position: absolute;
    top: var(--map-edge, 1rem);
    left: var(--map-edge, 1rem);
    z-index: 4;
    box-sizing: border-box;
    width: var(--map-search-width, 21.25rem);
    max-height: calc(100% - 2 * var(--map-edge, 1rem));
    padding: 1.25rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-surface);
    box-shadow: var(--shadow-panel);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .floors {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .ask {
    color: var(--theme-text);
    font-weight: 600;
  }

  .error {
    color: var(--theme-accent-text);
    font-weight: 600;
  }

  .editor {
    display: grid;
    gap: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--theme-line);
  }

  .editor label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
  }

  select {
    min-height: 2.75rem;
    padding-inline: 0.875rem;
    border: 1px solid var(--theme-text-muted);
    border-radius: var(--radius-xl);
    background: var(--theme-surface);
  }

  .controls {
    position: absolute;
    right: 1rem;
    bottom: calc(var(--viewer-pad-bottom, 0px) + 2.25rem);
    z-index: 3;
  }

  .back {
    position: absolute;
    top: 1rem;
    left: 1rem;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
    background: var(--theme-surface);
    box-shadow: var(--shadow-control);
    cursor: pointer;
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .credit {
    position: absolute;
    /* Above the phone sheet, not hidden behind it. */
    bottom: calc(var(--viewer-pad-bottom, 0px) + 0.375rem);
    left: 0.75rem;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.5rem;
    max-width: calc(100% - 1.5rem);
    font-size: 0.75rem;
    line-height: 1.3;
  }

  .credit button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    cursor: pointer;
  }

  @media (min-width: 48rem) {
    .credit {
      right: 0.75rem;
      left: auto;
    }
  }

  :global(.viewer-room-label) {
    padding: 0.25rem 0.5rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: 0 1px 3px rgb(26 13 13 / 0.28);
    color: var(--theme-text);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    /* No transform here: CSS2DRenderer writes one inline on every frame.
       Offset the label via its CSS2DObject position instead. */
    pointer-events: none;
  }

  /* The chosen room wears the map's own pin, its tip on the spot. */
  :global(.viewer-room-label.is-active) {
    z-index: 1;
    padding: 0.125rem 0;
    background: none;
    box-shadow: none;
    font-size: 0.875rem;
    -webkit-text-stroke: 3px var(--theme-pin-ring);
    paint-order: stroke fill;
  }

  :global(.viewer-room-label.is-active::before),
  :global(.viewer-room-label.is-active::after) {
    content: "";
    position: absolute;
    bottom: 100%;
    left: 50%;
    translate: -50% 0;
  }

  /* PinBalloon's outline. */
  :global(.viewer-room-label.is-active::before) {
    width: 52px;
    height: 61px;
    background: var(--theme-pin-class);
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 61'%3E%3Cpath d='M 26 61 C 24.6 61 23.6 59.7 22.6 57.7 C 21 54.5 19 52 16 50 C 10.4 47.6 5.8 43.5 3 38.2 C 0.2 32.9 -0.6 26.7 0.5 20.9 C 1.6 15 4.8 9.7 9.5 5.8 C 14.1 2 19.9 0 26 0 C 32 0 37.8 2 42.4 5.8 C 47.1 9.7 50.3 15 51.4 20.9 C 52.6 26.7 51.7 32.9 48.9 38.2 C 46.1 43.5 41.5 47.6 36 50 C 33 52 31 54.5 29.4 57.7 C 28.4 59.7 27.4 61 26 61 Z'/%3E%3C/svg%3E")
      center / contain no-repeat;
  }

  :global(.viewer-room-label.is-active::after) {
    bottom: calc(100% + 21px);
    width: 28px;
    height: 28px;
    background: var(--theme-on-pin-class);
    mask: url("/ui/class.svg") center / contain no-repeat;
  }
</style>
