<script lang="ts">
  import {
    jeepneyStore,
    mapToolsStore,
    mapViewStore,
    plannerStore,
    trailStore,
  } from "@lib/store.svelte";
  import { TERRAIN_ENABLED } from "@constants/map-terrain";
  import { setMapTilted } from "@lib/map-tilt";
  import { openTrailSheet } from "@lib/trail-sheet";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import TerrainControl from "@ui/TerrainControl.svelte";
  import WaybackImageryControl from "@ui/WaybackImageryControl.svelte";
  import MapTypePicker from "@ui/map-chrome/MapTypePicker.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Switch from "@ui/ui/Switch.svelte";
  import { campusTransit } from "../../../campus.config";

  let { tilted }: { tilted: boolean } = $props();

  const hasClasses = $derived(
    (plannerStore.activePlan?.sections.length ?? 0) > 0,
  );

  function toggleJeeps() {
    jeepneyStore.toggleLayer();
    // Turning routes on closes this panel for the other ways in.
    mapToolsStore.show("layers");
  }

  function toggleClasses() {
    if (hasClasses) mapViewStore.toggleHighlightMyBuildings();
    else mapToolsStore.show("classes");
  }
</script>

<MapTypePicker />
<WaybackImageryControl />
<ul>
  <Switch
    title="3D buildings"
    detail="Tilts the map"
    icon="building"
    checked={tilted}
    onclick={() => setMapTilted(!tilted)}
  >
    {#if TERRAIN_ENABLED}
      <ul class="sub"><TerrainControl variant="row" /></ul>
    {/if}
  </Switch>
  {#if campusTransit.enabled}
    <Switch
      title={campusTransit.label}
      icon="jeepney"
      checked={jeepneyStore.layerActive}
      onclick={toggleJeeps}
    />
  {/if}
  <Switch
    title="My classes"
    detail="Highlights your class buildings"
    icon="class"
    checked={hasClasses && mapViewStore.highlightMyBuildings}
    onclick={toggleClasses}
  />
  <Switch
    title="Makiling Trail"
    icon="flag"
    checked={trailStore.enabled}
    onclick={() => trailStore.toggle()}
  >
    <div class="pair trail">
      <Button
        kind="soft"
        size="small"
        onclick={() => {
          mapToolsStore.close();
          trailStore.requestFrame();
        }}
      >
        See the trail
      </Button>
      <Button kind="soft" size="small" onclick={() => openTrailSheet()}>
        Trail stops
      </Button>
    </div>
  </Switch>
</ul>
<div class="pair">
  <Button kind="secondary" onclick={() => mapToolsStore.show("tools")}>
    {#snippet icon()}<DesignIcon name="route" />{/snippet}
    Map tools
  </Button>
  <Button kind="secondary" onclick={() => mapToolsStore.show("pins")}>
    {#snippet icon()}<DesignIcon name="info" />{/snippet}
    Pin key
  </Button>
</div>

<style>
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  .sub {
    padding-left: 2.125rem;
  }

  .trail {
    padding-bottom: 0.75rem;
  }
</style>
