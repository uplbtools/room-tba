<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import {
    mapViewStore,
    plannerBuildingsStore,
    plannerStore,
  } from "@lib/store.svelte";
  import { mapOverlays } from "@lib/stores/map-overlays.svelte";
  import { routeToday } from "@lib/today-route";
  import DesignIcon from "./DesignIcon.svelte";
  import LocationNotice from "./LocationNotice.svelte";
  import NextClassCard from "./NextClassCard.svelte";
  import Button from "./ui/Button.svelte";
  import Card from "./ui/Card.svelte";

  /** Phones show it under the search instead. */
  const wide = new MediaQuery("min-width: 48rem");

  let { height = $bindable(0) }: { height?: number } = $props();

  const buildings = $derived(plannerBuildingsStore.buildingIds.size);
  /** "My classes" alone on the map gets to say what it shows. */
  const showingClasses = $derived(
    mapViewStore.highlightMyBuildings &&
      buildings > 0 &&
      (plannerStore.activePlan?.sections.length ?? 0) > 0 &&
      mapOverlays.active.length === 1,
  );
</script>

<aside class="map-card" aria-label="Campus overview" bind:offsetHeight={height}>
  {#if wide.current}<LocationNotice />{/if}
  {#if showingClasses}
    <Card aria-label="My classes">
      <h2>
        Your classes are in {buildings}
        {buildings === 1 ? "building" : "buildings"}
      </h2>
      <Button onclick={() => void routeToday()}>
        {#snippet icon()}<DesignIcon name="route" />{/snippet}
        See today’s class route
      </Button>
    </Card>
  {:else}
    <NextClassCard />
  {/if}
</aside>

<style>
  .map-card {
    display: grid;
    gap: 0.75rem;
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }
</style>
