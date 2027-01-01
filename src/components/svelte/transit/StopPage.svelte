<script lang="ts">
  import { openCampusBrowse } from "@lib/browse-campus";
  import { formatDuration } from "@lib/campus-route";
  import { copyLink } from "@lib/copy-link";
  import { directionsTo } from "@lib/directions-to";
  import {
    getGoogleMapsPinUrl,
    getGoogleStreetViewUrl,
  } from "@lib/google-maps-links";
  import { getJeepneyRouteShareUrl } from "@lib/share-links";
  import {
    jeepneyStore,
    locationStore,
    queryStore,
    sidePanelStore,
    transitStore,
  } from "@lib/store.svelte";
  import { activeDirection, routesAtStop } from "@lib/transit-direction";
  import { routeDisplay } from "@lib/transit-display";
  import { distinctStopCount, isLoopRoute } from "@lib/transit-route-kind";
  import { isRoutePanelQuery } from "@lib/transit-route-visibility";
  import { walkSeconds } from "@lib/travel-graph/walk-time";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import TransitStopEditor from "@ui/controls/TransitStopEditor.svelte";
  import Button from "@ui/ui/Button.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import JeepReports from "./JeepReports.svelte";

  // Oriented like the route page, so stop N here is pin N on the map.
  const route = $derived(transitStore.displayRoute(jeepneyStore.selectedRouteId));
  const index = $derived(jeepneyStore.selectedStopIndex);
  const stop = $derived(
    route && index !== null ? (route.stops[index] ?? null) : null,
  );
  const previous = $derived(
    route && index !== null ? (route.stops[index - 1] ?? null) : null,
  );
  const next = $derived(
    route && index !== null ? (route.stops[index + 1] ?? null) : null,
  );

  let walk = $state<number | null>(null);
  $effect(() => {
    const coords = locationStore.coords;
    const to = stop;
    walk = null;
    if (!coords || !to) return;
    let stale = false;
    walkSeconds(coords, [to.lon, to.lat])
      .then((value) => {
        if (!stale) walk = value;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });

  const position = $derived.by(() => {
    if (!route || index === null) return "";
    const way =
      activeDirection(route.id, transitStore.isReversed(route.id))?.label ??
      routeDisplay(route).title;
    const where =
      next === null
        ? "last stop"
        : `stop ${index + 1} of ${distinctStopCount(route)}`;
    return [way, where, walk !== null && `${formatDuration(walk)} walk`]
      .filter(Boolean)
      .join(", ");
  });

  /** Every route serving this kerb, the open one first. */
  const serving = $derived(
    route && stop
      ? routesAtStop(transitStore.routes, stop).sort(
          (a, b) =>
            Number(b.route.id === route.id) - Number(a.route.id === route.id),
        )
      : [],
  );

  function openRoute(event: MouseEvent, id: string) {
    // Plain clicks stay in the app; modified clicks open the link normally.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    // A stop opened over a pinned route (or another list) has no route page
    // behind it yet.
    if (!isRoutePanelQuery(queryStore.category, queryStore.queryValue)) {
      openCampusBrowse(queryStore, sidePanelStore, "jeepney");
    }
    jeepneyStore.openRouteOnMap(id);
    jeepneyStore.closeStop();
  }
</script>

{#if route && stop && index !== null}
  <div class="stop">
    <PanelHeader
      title={stop.name}
      detail={position}
      onclose={jeepneyStore.closeStop}
    />
    <nav aria-label="Stops along the route">
      <button
        type="button"
        disabled={!previous}
        onclick={() => jeepneyStore.openStop(index - 1)}
      >
        <DesignIcon name="back" />
        <span>
          <small>Previous</small>
          {previous?.name ?? "First stop"}
        </span>
      </button>
      <button
        type="button"
        disabled={!next}
        onclick={() => jeepneyStore.openStop(index + 1)}
      >
        <span>
          <small>Next</small>
          {next?.name ?? (isLoopRoute(route) ? "End of the loop" : "Last stop")}
        </span>
        <DesignIcon name="back" />
      </button>
    </nav>

    <JeepReports entries={serving} onroute={openRoute} />

    <div class="pair" data-sheet-peek-end>
      <Button
        aria-label={`Get directions to ${stop.name}`}
        onclick={() =>
          void directionsTo({ lat: stop.lat, lng: stop.lon, label: stop.name })}
      >
        {#snippet icon()}<DesignIcon name="directions" />{/snippet}
        Directions
      </Button>
      <Button
        kind="secondary"
        href={getGoogleStreetViewUrl(stop.lat, stop.lon)}
        target="_blank"
        aria-label={`Open ${stop.name} in Google Street View`}
      >
        {#snippet icon()}<DesignIcon name="external" />{/snippet}
        Street View
      </Button>
    </div>

    <p>{stop.description}</p>
    <div class="links">
      <Button
          kind="secondary"
          size="small"
          onclick={() => void copyLink(getJeepneyRouteShareUrl(route.id, index, route))}
        >
          Copy link
        </Button>
      <Button
        kind="secondary"
        size="small"
        href={getGoogleMapsPinUrl(stop.lat, stop.lon)}
        target="_blank"
        aria-label={`Open ${stop.name} in Google Maps`}
      >
        Google Maps
      </Button>
    </div>
    {#key stop.id ?? index}
      <TransitStopEditor
        routeId={route.id}
        routeName={routeDisplay(route).title}
        {stop}
        onRemoved={jeepneyStore.closeStop}
      />
    {/key}
  </div>
{/if}

<style>
  .stop {
    display: grid;
    gap: 0.75rem;
  }

  nav {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border: 1px solid var(--theme-line-strong);
    border-radius: var(--radius-xl);
  }

  nav button {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    min-height: 3.25rem;
    padding: 0.5rem 0.625rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }

  nav button + button {
    justify-content: flex-end;
    border-left: 1px solid var(--theme-line-strong);
    text-align: right;
  }

  nav button + button > :global(:last-child) {
    rotate: 180deg;
  }

  nav button:disabled {
    color: var(--theme-text-muted);
    font-weight: 400;
    cursor: default;
  }

  nav button:disabled > :global([aria-hidden]) {
    display: none;
  }

  nav button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  small {
    display: block;
    color: var(--theme-text-muted);
    font-size: 0.75rem;
    font-weight: 400;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
