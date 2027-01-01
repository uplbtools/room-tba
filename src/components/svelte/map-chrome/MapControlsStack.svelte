<script lang="ts" module>
  export type MapControlsController = {
    /** Degrees clockwise from north, like `map.getBearing()`. */
    readonly bearing: number;
    resetNorth: () => void;
    zoomBy: (delta: number) => void;
    recenter: () => void;
    exitTo2D: () => void;
  };
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import LocateFixed from "@lucide/svelte/icons/locate-fixed";
  import Navigation2 from "@lucide/svelte/icons/navigation-2";
  import Focus from "@lucide/svelte/icons/focus";
  import { MediaQuery } from "svelte/reactivity";
  import type { MapLibreEvent } from "maplibre-gl";
  import { CAMPUS_DEFAULT_CAMERA } from "@constants/map-terrain";
  import { locationStore, mapStore, toastStore } from "@lib/store.svelte";

  type Props = {
    /**
     * Drive the stack from a camera other than the main MapLibre map (the 3D
     * building viewer's three.js scene). Location and satellite hide, the
     * locate slot becomes "recenter", and the 2D button exits that view.
     */
    controller?: MapControlsController;
  };

  let { controller }: Props = $props();

  let bearing = $state(0);
  /** Until the map reports its camera, the bearing above is a placeholder. */
  let cameraKnown = $state(false);

  /** Touch screens zoom with a pinch; +/- buttons are a mouse affordance. */
  const coarsePointer = new MediaQuery("(pointer: coarse)");
  const showZoom = $derived(Boolean(controller) || !coarsePointer.current);

  const followMode = $derived(locationStore.followMode);
  const locateLabel = $derived(
    followMode === "heading"
      ? "Following your heading. Show north up"
      : followMode === "follow"
        ? locationStore.heading !== null
          ? "Following your location. Follow your heading"
          : "Following your location"
        : "My location",
  );
  /** The needle points north, so it turns against the map. */
  const northRotation = $derived(-(controller?.bearing ?? bearing));
  const homeBearing = CAMPUS_DEFAULT_CAMERA.bearing;
  /** Folded into -180..180; a degree of drift still counts as home. */
  const rotated = $derived(
    Math.abs(((((bearing - homeBearing + 180) % 360) + 360) % 360) - 180) > 1,
  );
  // Only while the map is turned, so a twist can always be undone with one
  // tap. Waits for the real camera: before the map loads, the placeholder
  // bearing could read as "rotated" and flash the compass over a blank map.
  const showCompass = $derived(
    Boolean(controller) || (cameraKnown && rotated),
  );

  function syncCamera() {
    const map = mapStore.mapInstance;
    if (!map) return;
    bearing = map.getBearing();
    cameraKnown = true;
  }

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    syncCamera();
    const onChange = () => syncCamera();
    map.on("rotate", onChange);
    map.on("pitch", onChange);
    map.on("move", onChange);
    return () => {
      map.off("rotate", onChange);
      map.off("pitch", onChange);
      map.off("move", onChange);
    };
  });

  function resetNorth() {
    if (controller) return controller.resetNorth();
    mapStore.mapInstance?.easeTo({ bearing: homeBearing, duration: 400 });
  }

  /**
   * Locate button, Google Maps style: the first tap finds you and follows
   * the dot; the next turns the map with your compass heading; the next goes
   * back to north-up following. Dragging the map stops following.
   */
  function cycleLocate() {
    if (!locationStore.coords) {
      // Fly to the first fix as soon as it lands (see the effect below).
      flyOnFix = true;
      locationStore.followMode = "follow";
      locationStore.requestLocation();
      return;
    }
    const map = mapStore.mapInstance;
    if (!map) {
      toastStore.show("Map component is still initializing", "info");
      return;
    }
    if (followMode === "off") {
      locationStore.followMode = "follow";
      map.flyTo({
        center: locationStore.coords,
        zoom: Math.max(map.getZoom(), 17),
        duration: 1200,
      });
      return;
    }
    if (followMode === "follow" && locationStore.heading !== null) {
      locationStore.followMode = "heading";
      map.easeTo({
        center: locationStore.coords,
        bearing: locationStore.heading,
        duration: 600,
      });
      return;
    }
    // Following without a compass, or leaving heading mode: re-centre with
    // the map back at its home orientation.
    locationStore.followMode = "follow";
    map.easeTo({
      center: locationStore.coords,
      bearing: followMode === "heading" ? homeBearing : map.getBearing(),
      duration: 600,
    });
  }

  /** Set by a locate tap made before there was a fix. */
  let flyOnFix = false;

  // Keep the dot (and, in heading mode, the compass) under the camera. The
  // mode itself is untracked: cycleLocate animates each mode change, and an
  // extra ease here would cut that animation short. Heading is only a
  // dependency in heading mode, so compass jitter never moves a north-up map.
  $effect(() => {
    const map = mapStore.mapInstance;
    const coords = locationStore.coords;
    if (!map || !coords) return;
    const mode = untrack(() => locationStore.followMode);
    if (mode === "off") return;
    if (flyOnFix) {
      flyOnFix = false;
      map.flyTo({
        center: coords,
        zoom: Math.max(map.getZoom(), 17),
        duration: 1200,
      });
      return;
    }
    const heading = mode === "heading" ? locationStore.heading : null;
    map.easeTo({
      center: coords,
      ...(heading !== null ? { bearing: heading } : {}),
      duration: 300,
    });
  });

  // A hand on the map ends following, like every map app. Camera moves the
  // app makes itself carry no originalEvent.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    const stopFollowing = (event: MapLibreEvent<unknown>) => {
      if (!(event as { originalEvent?: unknown }).originalEvent) return;
      if (locationStore.followMode !== "off") locationStore.followMode = "off";
    };
    map.on("dragstart", stopFollowing);
    map.on("rotatestart", stopFollowing);
    return () => {
      map.off("dragstart", stopFollowing);
      map.off("rotatestart", stopFollowing);
    };
  });

  function zoomBy(delta: number) {
    if (controller) return controller.zoomBy(delta);
    const map = mapStore.mapInstance;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 200 });
  }
</script>

<div class="map-controls-stack" aria-label="Map controls">
  {#if showCompass}
    <button
      type="button"
      class="map-ctrl map-ctrl--compass"
      aria-label="Face north"
      title="Face north"
      onclick={resetNorth}
    >
      <svg
        class="map-ctrl__compass-img"
        style={`transform: rotate(${northRotation}deg)`}
        viewBox="0 0 44 44"
        width="44"
        height="44"
        aria-hidden="true"
      >
        <path class="north" d="M22 8L27 22H17Z" />
        <path class="south" d="M22 36L17 22H27Z" />
      </svg>
    </button>
  {/if}

  {#if controller}
    <button
      type="button"
      class="map-ctrl"
      aria-label="Recenter building"
      title="Recenter"
      onclick={controller.recenter}
    >
      <Focus size={22} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="map-ctrl map-ctrl--label"
      aria-label="Exit 3D view to the 2D map"
      title="2D map"
      onclick={controller.exitTo2D}
    >
      2D
    </button>
  {:else}
  <button
    type="button"
    class="map-ctrl map-ctrl--locate"
    class:map-ctrl--following={followMode !== "off"}
    data-follow={followMode}
    aria-label={locateLabel}
    title={locateLabel}
    aria-pressed={followMode !== "off"}
    onclick={cycleLocate}
  >
    {#if followMode === "heading"}
      <Navigation2 size={22} aria-hidden="true" fill="currentColor" />
    {:else if followMode === "follow" && locationStore.coords}
      <LocateFixed size={22} aria-hidden="true" />
    {:else}
      <DesignIcon name="locate" size={22} />
    {/if}
  </button>
  {/if}

  {#if showZoom}
  <div class="map-ctrl-zoom" role="group" aria-label="Zoom">
    <button
      type="button"
      class="map-ctrl"
      aria-label="Zoom in"
      onclick={() => zoomBy(1)}
    >
      <DesignIcon name="plus" size={22} />
    </button>
    <button
      type="button"
      class="map-ctrl"
      aria-label="Zoom out"
      onclick={() => zoomBy(-1)}
    >
      <DesignIcon name="minus" size={22} />
    </button>
  </div>
  {/if}
</div>

<style>
  .map-controls-stack,
  .map-ctrl-zoom {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .map-controls-stack {
    pointer-events: auto;
  }

  .map-ctrl {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--shadow-control);
    cursor: pointer;
  }

  .map-ctrl:hover {
    background: var(--theme-soft);
  }

  .map-ctrl:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .map-ctrl--label {
    font-size: 0.875rem;
    font-weight: 600;
  }

  /* Following: the button turns the blue of the location dot, the way
     Google Maps marks an active locate. */
  .map-ctrl--following {
    color: var(--theme-you);
  }

  .map-ctrl--compass {
    animation: map-ctrl-compass-in var(--motion-duration-fast, 150ms) ease-out;
  }

  .map-ctrl__compass-img {
    transition: transform 80ms linear;
  }

  .north {
    fill: var(--theme-accent-text);
  }

  .south {
    fill: var(--theme-line-strong);
  }

  @keyframes map-ctrl-compass-in {
    from {
      opacity: 0;
      transform: scale(0.8);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .map-ctrl--compass {
      animation: none;
    }

    .map-ctrl__compass-img {
      transition: none;
    }
  }
</style>
