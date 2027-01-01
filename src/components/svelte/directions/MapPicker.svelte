<script lang="ts">
  import { getAppData } from "@lib/context";
  import { campusSpots, nearestSpots } from "@lib/nearby";
  import { portal } from "@lib/portal";
  import { directionsStore, mapStore, sidePanelStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PinBalloon from "@ui/map/PinBalloon.svelte";
  import Button from "@ui/ui/Button.svelte";

  /**
   * Choose a spot by moving the map under a fixed pin: on a phone a finger
   * covers the very place it taps.
   */

  /** Farther than this, naming a place misleads more than it helps. */
  const NEAR_METERS = 80;

  const appData = getAppData();
  const spots = $derived(campusSpots(appData()));

  let height = $state(0);
  let width = $state(0);
  /** The pin stands in the middle of the map the sheet leaves free. */
  const tip = $derived({
    x: width / 2,
    y: (sidePanelStore.mobileSheetTop || height) / 2,
  });

  let center = $state<{ lat: number; lng: number } | null>(null);
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    const at = [tip.x, tip.y] as [number, number];
    const sync = () => {
      const { lat, lng } = map.unproject(at);
      center = { lat, lng };
    };
    sync();
    map.on("move", sync);
    return () => map.off("move", sync);
  });

  const near = $derived.by(() => {
    if (!center) return null;
    const [spot] = nearestSpots(
      spots,
      { lat: center.lat, lon: center.lng },
      1,
    );
    return spot && spot.meters <= NEAR_METERS ? spot : null;
  });

  const confirmLabel = $derived(
    directionsStore.addingStop
      ? "Stop here"
      : directionsStore.picking === "origin"
        ? "Start here"
        : "Go here",
  );

  function confirm() {
    if (!center) return;
    directionsStore.takePick({
      ...center,
      label: near ? near.name : "Dropped pin",
      dropped: true,
    });
  }
</script>

<svelte:window bind:innerHeight={height} bind:innerWidth={width} />

<!-- Out of the sheet, which moves and clips what is inside it. -->
<div class="over-map" use:portal={".app-layout"}>
  <p>Move the map to place the pin</p>
  <div
    class="pin"
    style:left={`${tip.x}px`}
    style:top={`${tip.y}px`}
    aria-hidden="true"
  >
    <PinBalloon />
    <span></span>
  </div>
</div>

<div class="text" role="status">
  <h2>{near ? near.name : "Dropped pin"}</h2>
  <p>{near ? "Nearest place to the pin" : "No named place right here"}</p>
</div>
<div class="actions" data-sheet-peek-end>
  <Button onclick={confirm}>
    {#snippet icon()}<DesignIcon name="check" />{/snippet}
    {confirmLabel}
  </Button>
  <Button kind="secondary" onclick={directionsStore.cancelMapPick}>
    {#snippet icon()}<DesignIcon name="close" />{/snippet}
    Cancel
  </Button>
</div>

<style>
  .over-map > p,
  .pin {
    position: fixed;
    z-index: 2;
    pointer-events: none;
  }

  .over-map > p {
    top: calc(var(--staging-banner-height, 0px) + 0.75rem);
    left: 0.75rem;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: var(--shadow-control);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .pin {
    translate: -50% -100%;
  }

  .pin span {
    position: absolute;
    top: 18px;
    left: 18px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--theme-pin-ring);
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  .text p {
    margin-top: 0.125rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
</style>
