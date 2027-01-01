<script lang="ts">
  import { getAppData } from "@lib/context";
  import { formatDuration } from "@lib/campus-route";
  import { clearMapFilter } from "@lib/map-filters";
  import { jeepneyStore, locationStore, transitStore } from "@lib/store.svelte";
  import {
    CAMPUS_ROUTE_DISPLAY,
    OUT_OF_TOWN_ROUTES,
  } from "@constants/transit-display";
  import {
    nearestStopIndex,
    routeDisplay,
    terminalIndex,
  } from "@lib/transit-display";
  import { transitRouteKind } from "@lib/transit-route-kind";
  import { walkSecondsToEach } from "@lib/travel-graph/walk-time";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PlaceSheetTabs from "@ui/controls/PlaceSheetTabs.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";
  import RouteBadge from "./RouteBadge.svelte";

  const appData = getAppData();

  const order = Object.keys(CAMPUS_ROUTE_DISPLAY);
  const campus = $derived(
    transitStore.routes
      .filter((route) => transitRouteKind(route) === "campus")
      .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
  );
  const listed = new Set(
    OUT_OF_TOWN_ROUTES.flatMap((entry) => [entry.id, entry.backId]),
  );
  const away = $derived([
    ...OUT_OF_TOWN_ROUTES.filter((entry) => transitStore.getRoute(entry.id)),
    // A route someone added since: still listed, under its own name.
    ...transitStore.routes
      .filter(
        (route) => transitRouteKind(route) !== "campus" && !listed.has(route.id),
      )
      .map((route) => ({ id: route.id, title: route.name, detail: "" })),
  ]);

  /** A building to start from, for a student who keeps location off. */
  let building = $state<{ name: string; at: [number, number] } | null>(null);
  let choosing = $state(false);
  const from = $derived(building?.at ?? locationStore.coords);

  type Near = { routeId: string; stopIndex: number; walk: number | null };
  let near = $state<Near[]>([]);
  $effect(() => {
    const start = from;
    const found = start
      ? campus.flatMap((route): Near[] => {
          const terminal = terminalIndex(route, false);
          const stopIndex =
            terminal >= 0 ? terminal : nearestStopIndex(route, start);
          return stopIndex < 0
            ? []
            : [{ routeId: route.id, stopIndex, walk: null }];
        })
      : [];
    near = found;
    jeepneyStore.nearStops = found;
    if (!start || found.length === 0) return;
    let stale = false;
    const stops = found.map(
      ({ routeId, stopIndex }) =>
        transitStore.getRoute(routeId)?.stops[stopIndex],
    );
    walkSecondsToEach(
      start,
      stops.map((stop): [number, number] => [stop?.lon ?? 0, stop?.lat ?? 0]),
    )
      .then((walks) => {
        if (stale) return;
        near = found
          .map((entry, i) => ({ ...entry, walk: walks[i] ?? null }))
          .sort((a, b) => (a.walk ?? Infinity) - (b.walk ?? Infinity));
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });

  const rows = $derived(
    jeepneyStore.listTab === "near"
      ? near.flatMap(({ routeId, stopIndex, walk }) => {
          const route = transitStore.getRoute(routeId);
          const stop = route?.stops[stopIndex];
          if (!route || !stop) return [];
          return [
            {
              route,
              detail:
                walk === null
                  ? stop.name
                  : `${stop.name}, ${formatDuration(walk)} walk`,
            },
          ];
        })
      : campus.map((route) => ({
          route,
          detail: CAMPUS_ROUTE_DISPLAY[route.id]?.goes,
        })),
  );

  const buildings = $derived(
    (appData().buildings ?? [])
      .filter((row) => row.lat !== null && row.lon !== null)
      .toSorted((a, b) => a.buildingName.localeCompare(b.buildingName)),
  );
</script>

<div class="routes">
  <PanelHeader
    title={choosing ? "Start from" : "Jeepneys and buses"}
    onback={choosing ? () => (choosing = false) : undefined}
    onclose={clearMapFilter}
  />
  {#if choosing}
    <ul>
      {#each buildings as row (row.id)}
        <Row
          title={row.buildingName}
          onclick={() => {
            building = { name: row.buildingName, at: [row.lon, row.lat] };
            choosing = false;
          }}
        >
          {#snippet icon()}<DesignIcon name="building" size={22} />{/snippet}
        </Row>
      {/each}
    </ul>
  {:else}
    <PlaceSheetTabs
      label="Which routes"
      tabs={[
        { id: "near", label: "Near you" },
        { id: "campus", label: "On campus" },
        { id: "away", label: "Out of town" },
      ]}
      active={jeepneyStore.listTab}
      onselect={(id) =>
        (jeepneyStore.listTab = id as typeof jeepneyStore.listTab)}
    />
    {#if jeepneyStore.listTab === "near" && !from}
      <p>
        Turn on location to see the closest stops, or start from a building.
      </p>
      <div class="grid" data-sheet-peek-end>
        <Button onclick={() => locationStore.requestLocation()}>
          {#snippet icon()}<DesignIcon name="locate" />{/snippet}
          Turn on location
        </Button>
        <Button kind="secondary" onclick={() => (choosing = true)}>
          {#snippet icon()}<DesignIcon name="building" />{/snippet}
          Choose a building
        </Button>
      </div>
    {:else}
      {#if jeepneyStore.listTab === "near" && building}
        <p>
          From {building.name}.
          <button type="button" onclick={() => (choosing = true)}>Change</button>
        </p>
      {/if}
      <ul data-sheet-peek-end>
        {#if jeepneyStore.listTab === "away"}
          {#each away as entry (entry.id)}
            <Row title={entry.title} detail={entry.detail}>
              {#snippet icon()}<DesignIcon name="jeepney" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label={`View ${entry.title}, ${entry.detail}`}
                  onclick={() => jeepneyStore.openRouteOnMap(entry.id)}
                >
                  View
                </Button>
              {/snippet}
            </Row>
          {/each}
        {:else}
          {#each rows as row (row.route.id)}
            {@const title = routeDisplay(row.route).title}
            <Row {title} detail={row.detail}>
              {#snippet icon()}<RouteBadge route={row.route} line />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label={`View ${title}`}
                  onclick={() => jeepneyStore.openRouteOnMap(row.route.id)}
                >
                  View
                </Button>
              {/snippet}
            </Row>
          {/each}
        {/if}
      </ul>
      {#if jeepneyStore.listTab === "away"}
        <Notice
          icon="info"
          title="Boarding at Olivarez or the Junction?"
          detail="Ride a Kaliwa or Kanan jeep to get there from campus."
        />
      {:else}
        <p>Every campus jeep: ₱14 regular, ₱12 student, PWD or senior</p>
      {/if}
      <div class="grid">
        <Button kind="secondary" href="/api/transit-map" target="_blank">
          {#snippet icon()}<DesignIcon name="external" />{/snippet}
          Printable jeep map
        </Button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .routes,
  .grid {
    display: grid;
    gap: 0.75rem;
  }

  .grid {
    gap: 0.5rem;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  p button {
    color: var(--theme-accent-text);
    font-weight: 600;
    text-decoration: underline;
    cursor: pointer;
  }
</style>
