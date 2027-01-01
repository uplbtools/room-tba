<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";

  import Plus from "@lucide/svelte/icons/plus";
  import MapChromeActionChip from "@ui/map-chrome/MapChromeActionChip.svelte";
  import { directionsStore, locationStore } from "@lib/store.svelte";

  type Props = {
    onstart?: () => void;
    lat: number;
    lon: number;
    destinationLabel?: string;
    /** Set for a room: arriving at the building goes on to finding it. */
    roomCode?: string;
    label?: string;
    toolbar?: boolean;
    /** Filled main action (place sheet header). */
    primary?: boolean;
  };

  let {
    onstart,
    lat,
    lon,
    destinationLabel,
    roomCode,
    label = "Directions",
    toolbar = true,
    primary = false,
  }: Props = $props();

  const addingStop = $derived(
    directionsStore.active && directionsStore.addingStop,
  );

  const ariaLabel = $derived(
    addingStop
      ? `Add ${destinationLabel ?? "this place"} as a stop`
      : destinationLabel
        ? `Get directions to ${destinationLabel}`
        : "Get directions",
  );

  const chipLabel = $derived(addingStop ? "Add stop" : label);

  function onChipClick() {
    const endpoint = {
      lat,
      lng: lon,
      label: destinationLabel ?? "Destination",
      roomCode,
    };

    if (directionsStore.active && directionsStore.addingStop) {
      void directionsStore.addWaypoint(endpoint);
      return;
    }

    onstart?.();
    locationStore.requestLocation();
    // Multi-modal directionsStore owns the session. Do not also set
    // locationStore.destination — that feeds the legacy OSRM polyline, which
    // would redraw after close once directionsStore.active flips false.
    void directionsStore.open(
      endpoint,
      locationStore.coords
        ? {
            lat: locationStore.coords[1],
            lng: locationStore.coords[0],
            label: "Your location",
          }
        : null,
    );
  }
</script>

<MapChromeActionChip {toolbar} {primary} {ariaLabel} onclick={onChipClick}>
  {#if addingStop}
    <Plus size={14} aria-hidden="true" />
  {:else}
    <DesignIcon name="directions" />
  {/if}
  {chipLabel}
</MapChromeActionChip>
