<script lang="ts">
  import { CAMPUS_DEFAULT_CAMERA } from "@constants/map-terrain";
  import { mapStore } from "@lib/store.svelte";
  import { setMapTilted } from "@lib/map-tilt";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PlaceSheetTabs from "@ui/controls/PlaceSheetTabs.svelte";
  import Button from "@ui/ui/Button.svelte";

  let { tilted }: { tilted: boolean } = $props();

  const STEP = 45;

  function turn(degrees: number) {
    const map = mapStore.mapInstance;
    map?.easeTo({ bearing: map.getBearing() + degrees, duration: 400 });
  }
</script>

<section aria-labelledby="map-turn">
  <h3 id="map-turn">Turn</h3>
  <div class="pair">
    <Button kind="secondary" aria-label="Turn left" onclick={() => turn(-STEP)}>
      {#snippet icon()}<DesignIcon name="undo" />{/snippet}
      Left
    </Button>
    <Button kind="secondary" aria-label="Turn right" onclick={() => turn(STEP)}>
      {#snippet icon()}<DesignIcon name="retry" />{/snippet}
      Right
    </Button>
  </div>
  <Button
    onclick={() =>
      mapStore.mapInstance?.easeTo({
        bearing: CAMPUS_DEFAULT_CAMERA.bearing,
        duration: 400,
      })}
  >
    {#snippet icon()}<DesignIcon name="compass" />{/snippet}
    Face north
  </Button>
</section>
<section>
  <h3>Tilt</h3>
  <PlaceSheetTabs
    label="Tilt"
    tabs={[
      { id: "flat", label: "Flat" },
      { id: "tilted", label: "Tilted" },
    ]}
    active={tilted ? "tilted" : "flat"}
    onselect={(id) => setMapTilted(id === "tilted")}
  />
</section>

<style>
  section {
    display: grid;
    gap: 0.5rem;
  }

  h3 {
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
</style>
