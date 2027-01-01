<script lang="ts">
  import { describeLocationFix } from "@lib/geolocation";
  import { locationStore, mapStore } from "@lib/store.svelte";
  import DesignIcon from "./DesignIcon.svelte";
  import Button from "./ui/Button.svelte";
  import Card from "./ui/Card.svelte";

  /** What the blue dot is up to: still looking, or only roughly right. */
  let dismissed = $state(false);
  const looking = $derived(locationStore.isTracking && !locationStore.coords);
  const rough = $derived(
    locationStore.coords !== null &&
      describeLocationFix(locationStore.accuracyMeters).level ===
        "approximate",
  );
  $effect(() => {
    // A new search for the location is news again.
    if (looking) dismissed = false;
  });

  function setItMyself() {
    const center = mapStore.mapInstance?.getCenter();
    if (center) locationStore.setByHand([center.lng, center.lat]);
  }
</script>

{#if (looking || rough) && !dismissed}
  <div class="location-notice" role="status">
    <Card>
      <div class="row">
        <DesignIcon name="locate" size={22} />
        <div>
          <strong>
            {looking ? "Finding your location" : "Your location isn’t exact"}
          </strong>
          <p>
            {looking
              ? "This can take a few seconds indoors"
              : "You’re somewhere in the circle"}
          </p>
        </div>
        <button type="button" aria-label="Close" onclick={() => (dismissed = true)}>
          <DesignIcon name="close" size={22} />
        </button>
      </div>
      {#if rough}
        <div class="pair">
          <Button kind="soft" size="small" onclick={locationStore.retry}>
            {#snippet icon()}<DesignIcon name="retry" size={18} />{/snippet}
            Try again
          </Button>
          <Button kind="soft" size="small" onclick={setItMyself}>
            {#snippet icon()}<DesignIcon name="pin" size={18} />{/snippet}
            Use map center
          </Button>
        </div>
      {/if}
    </Card>
  </div>
{/if}

<style>
  .location-notice {
    pointer-events: auto;
  }

  .location-notice > :global(.card) {
    gap: 0.5rem;
    padding: 0.75rem;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .row div {
    flex: 1;
    min-width: 0;
  }

  strong {
    font-weight: 600;
    line-height: 1.3;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.5rem;
    border-radius: 50%;
    cursor: pointer;
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
</style>
