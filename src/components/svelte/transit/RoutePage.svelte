<script lang="ts">
  import {
    JEEPNEY_RIDING_NOTES,
    ROUTE_BOARDING_NOTES,
    ROUTE_END_BOARDS,
    resolveRouteGeometry,
    routeSchedule,
    type StoredRouteGeometry,
    TOWN_JEEPNEY_RIDING_NOTES,
    TRANSIT_DATA_CREDIT,
  } from "@constants/jeepney-routes";
  import jeepneyGeometries from "@constants/jeepney-geometries.json";
  import {
    CAMPUS_ROUTE_DISPLAY,
    ROUTE_STOP_NOTES,
  } from "@constants/transit-display";
  import { formatDuration } from "@lib/campus-route";
  import { copyLink } from "@lib/copy-link";
  import { directionsTo } from "@lib/directions-to";
  import { clearMapFilter } from "@lib/map-filters";
  import { getJeepneyRouteShareUrl } from "@lib/share-links";
  import {
    adminAuthStore,
    jeepneyStore,
    locationStore,
    transitStore,
  } from "@lib/store.svelte";
  import { routeDirections } from "@lib/transit-direction";
  import {
    nearestStopIndex,
    outOfTown,
    routeDisplay,
    terminalIndex,
  } from "@lib/transit-display";
  import { routeReportLine } from "@lib/transit-reports";
  import {
    fetchRouteReports,
    type ReportsResponse,
  } from "@lib/transit-reports-client";
  import {
    distinctStopCount,
    routeFareInfo,
    transitRouteKind,
  } from "@lib/transit-route-kind";
  import { routeScheduleSummary } from "@lib/transit-schedule";
  import { walkSeconds } from "@lib/travel-graph/walk-time";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PlaceSheetTabs from "@ui/controls/PlaceSheetTabs.svelte";
  import TransitStopEditor from "@ui/controls/TransitStopEditor.svelte";
  import TransitSignboard from "@ui/modal/TransitSignboard.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";
  import RouteBadge from "./RouteBadge.svelte";
  import StopLine from "./StopLine.svelte";

  // In the direction the rider picked, so the stops match the map.
  const route = $derived(transitStore.displayRoute(jeepneyStore.selectedRouteId));
  const look = $derived(route ? routeDisplay(route) : null);
  const campus = $derived(route ? CAMPUS_ROUTE_DISPLAY[route.id] : undefined);
  const kind = $derived(route ? transitRouteKind(route) : "campus");

  // Two ways: one route ridden backwards, or a bus and the bus back.
  const directions = $derived(route ? routeDirections(route.id) : null);
  const pair = $derived.by(() => {
    const entry = route ? outOfTown(route.id) : null;
    return entry?.backId && transitStore.getRoute(entry.backId) ? entry : null;
  });
  const tabs = $derived(
    directions
      ? [
          { id: "forward", label: directions.forward.label },
          { id: "reverse", label: directions.reverse.label },
        ]
      : pair
        ? [
            { id: pair.id, label: "From UPLB" },
            { id: pair.backId ?? "", label: "Back to UPLB" },
          ]
        : [],
  );
  const reversed = $derived(route ? transitStore.isReversed(route.id) : false);
  const activeTab = $derived(
    directions ? (reversed ? "reverse" : "forward") : (route?.id ?? ""),
  );
  function chooseTab(id: string) {
    if (directions && route) transitStore.setReversed(route.id, id === "reverse");
    else jeepneyStore.openRouteOnMap(id);
  }
  const way = $derived(
    directions ? directions[reversed ? "reverse" : "forward"] : null,
  );

  // Where to get on: the closest stop, or the terminal when jeeps fill up
  // there. Rides out of town leave from their first stop.
  const terminal = $derived(route ? terminalIndex(route, reversed) : -1);
  const atStart = $derived(kind !== "campus" || terminal >= 0);
  const boardIndex = $derived(
    !route
      ? -1
      : atStart || !locationStore.coords
        ? Math.max(0, terminal)
        : nearestStopIndex(route, locationStore.coords),
  );
  const boardStop = $derived(route?.stops[boardIndex] ?? null);
  let walk = $state<number | null>(null);
  $effect(() => {
    const coords = locationStore.coords;
    const stop = boardStop;
    walk = null;
    if (!coords || !stop) return;
    let stale = false;
    walkSeconds(coords, [stop.lon, stop.lat])
      .then((value) => {
        if (!stale) walk = value;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });
  const walkText = $derived(
    walk === null ? null : `${formatDuration(walk)} walk`,
  );
  const boardDetail = $derived(
    [atStart || !locationStore.coords ? "Where it starts" : "Your nearest stop", walkText]
      .filter(Boolean)
      .join(", "),
  );
  $effect(() => {
    if (!route || boardIndex < 0) return;
    jeepneyStore.nearStops = [{ routeId: route.id, stopIndex: boardIndex }];
  });

  const fare = $derived(route ? routeFareInfo(route) : null);
  const fareText = $derived.by(() => {
    if (!fare) return "";
    switch (fare.kind) {
      case "ticketed":
        return fare.ticketing.price
          ? `₱${fare.ticketing.price} on ${fare.ticketing.operator}’s site, checked ${fare.ticketing.priceCheckedOn}`
          : `See the fare on ${fare.ticketing.operator}’s site`;
      case "fixed":
        return `₱${fare.fare.regular} regular, ₱${fare.fare.discounted} student, PWD or senior`;
      case "end-to-end":
        return `₱${fare.fare.regular} the whole way, ₱${fare.fare.discounted} student, PWD or senior`;
      case "distance":
        return `From ₱${fare.minimum.regular}, or ₱${fare.minimum.discounted} student, PWD or senior`;
      default:
        return fare.note;
    }
  });

  const timetable = $derived(route ? routeSchedule(route.id) : null);
  const schedule = $derived(route ? routeScheduleSummary(route.id) : null);
  const endBoards = $derived(route ? (ROUTE_END_BOARDS[route.id] ?? []) : []);
  const ridingNotes = $derived(
    kind === "campus"
      ? JEEPNEY_RIDING_NOTES
      : kind === "town"
        ? TOWN_JEEPNEY_RIDING_NOTES
        : [],
  );
  // Say so when the drawn line is inferred rather than traced from the
  // operator's mapped route; riders plan around these lines.
  const geometryNote = $derived(
    route
      ? resolveRouteGeometry(
          route,
          jeepneyGeometries as Record<string, StoredRouteGeometry>,
        ).caveat
      : null,
  );

  // Rider reports from the last hour; null (no line at all) until loaded or
  // when the request fails, so a failure never reads as "No recent reports".
  let routeReports = $state<ReportsResponse | null>(null);
  let reportsNow = $state(Date.now());
  const routeId = $derived(route?.id ?? null);
  $effect(() => {
    const id = routeId;
    routeReports = null;
    if (!id) return;
    let cancelled = false;
    const load = () =>
      fetchRouteReports(id).then((result) => {
        if (cancelled) return;
        routeReports = result;
        reportsNow = Date.now();
      });
    void load();
    const poll = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  });
  const reportLine = $derived(
    route && routeReports
      ? routeReportLine(
          routeReports.reports,
          route.stops,
          reportsNow + routeReports.skewMs,
        )
      : null,
  );

  let suggestOpen = $state(false);

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    // A focused field (the stop editor) has its own Escape.
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [contenteditable]")
    ) {
      return;
    }
    if (jeepneyStore.allStops) jeepneyStore.allStops = false;
    else clearMapFilter();
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if !route || !look}
  <PanelHeader
    title="This route is no longer available"
    onclose={clearMapFilter}
  />
{:else}
  {@const stopCount = distinctStopCount(route)}
  <div class="route">
    <header>
      {#if campus}<RouteBadge {route} line />{/if}
      <h2>
        {jeepneyStore.allStops
          ? `${way?.label ?? look.title}, ${stopCount} stops`
          : look.title}
      </h2>
      <button type="button" aria-label="Close" onclick={clearMapFilter}>
        <DesignIcon name="close" size={24} />
      </button>
    </header>

    {#if jeepneyStore.allStops}
      {#if ROUTE_STOP_NOTES[route.id]}
        <Notice icon="info" detail={ROUTE_STOP_NOTES[route.id]} />
      {/if}
      <StopLine
        {route}
        marked={locationStore.coords && !atStart
          ? { index: boardIndex, note: walkText ?? "Nearest" }
          : null}
        onpick={(index) => jeepneyStore.openStop(index)}
      />
      <Button
        kind="secondary"
        aria-expanded={suggestOpen}
        onclick={() => (suggestOpen = !suggestOpen)}
      >
        {#snippet icon()}<DesignIcon name="plus" />{/snippet}
        {adminAuthStore.canPublish ? "Add a stop" : "Suggest a stop"}
      </Button>
      <TransitStopEditor
        routeId={route.id}
        routeName={look.title}
        bind:expanded={suggestOpen}
        showToggle={false}
      />
      <Button
        kind="secondary"
        onclick={() => (jeepneyStore.allStops = false)}
      >
        {#snippet icon()}<DesignIcon name="back" />{/snippet}
        Back to {look.title}
      </Button>
    {:else}
      {#if tabs.length > 0}
        <PlaceSheetTabs
          label="Direction"
          {tabs}
          active={activeTab}
          onselect={chooseTab}
        />
      {/if}
      {#if campus?.notice}
        <Notice
          icon="info"
          title={campus.notice.title}
          detail={campus.notice.detail}
        />
      {:else if way}
        <p>{way.summary}</p>
      {:else if kind !== "campus" && ROUTE_BOARDING_NOTES[route.id]}
        <Notice
          icon="info"
          title="Where to board"
          detail={ROUTE_BOARDING_NOTES[route.id]}
        />
      {/if}
      {#if timetable?.departures?.length}
        <section aria-labelledby="route-times">
          <h3 id="route-times">Leaves {timetable.days}</h3>
          <ul class="times">
            {#each timetable.departures as time (time)}<li>{time}</li>{/each}
          </ul>
        </section>
      {/if}
      {#if boardStop}
        <ul>
          <Row title={boardStop.name} detail={boardDetail}>
            {#snippet icon()}<DesignIcon name="walk" size={22} />{/snippet}
          </Row>
        </ul>
      {/if}
      <p>{fareText}</p>
      <div class="pair" data-sheet-peek-end>
        {#if fare?.kind === "ticketed"}
          <Button href={fare.ticketing.url} target="_blank">
            {#snippet icon()}<DesignIcon name="external" />{/snippet}
            Book on {fare.ticketing.operator}
          </Button>
        {/if}
        {#if boardStop}
          <Button
            kind={fare?.kind === "ticketed" ? "secondary" : "primary"}
            onclick={() =>
              void directionsTo({
                lat: boardStop.lat,
                lng: boardStop.lon,
                label: boardStop.name,
              })}
          >
            {#snippet icon()}<DesignIcon name="directions" />{/snippet}
            {terminal >= 0 ? "Go to terminal" : "Go to stop"}
          </Button>
        {/if}
        {#if fare?.kind !== "ticketed"}
          <Button kind="secondary" onclick={() => (jeepneyStore.allStops = true)}>
            {#snippet icon()}<DesignIcon name="list" />{/snippet}
            {stopCount} stops
          </Button>
        {/if}
      </div>

      <section aria-labelledby="route-more">
        <h3 id="route-more">Good to know</h3>
        <ul>
          {#if reportLine}
            <Row
              title={reportLine.last}
              detail={reportLine.frequency ?? undefined}
              quiet
            >
              {#snippet icon()}<DesignIcon name="jeepney" size={22} />{/snippet}
            </Row>
          {/if}
          {#if schedule && !timetable?.departures?.length}
            <Row
              title={schedule.hours}
              detail={schedule.note ?? undefined}
              quiet
            >
              {#snippet icon()}<DesignIcon name="clock" size={22} />{/snippet}
            </Row>
          {:else if schedule?.note}
            <Row title={schedule.note} quiet>
              {#snippet icon()}<DesignIcon name="clock" size={22} />{/snippet}
            </Row>
          {/if}
          {#if terminal >= 0 && ROUTE_BOARDING_NOTES[route.id]}
            <Row title={ROUTE_BOARDING_NOTES[route.id] ?? ""} quiet>
              {#snippet icon()}<DesignIcon name="pin" size={22} />{/snippet}
            </Row>
          {/if}
          {#if fare && fare.kind !== "ticketed" && fare.kind !== "unverified"}
            <Row title={fare.note} quiet>
              {#snippet icon()}<DesignIcon name="info" size={22} />{/snippet}
            </Row>
          {/if}
        </ul>
      </section>

      {#if endBoards.length > 0}
        <section aria-labelledby="route-ends">
          <h3 id="route-ends">What the sign says</h3>
          <ul>
            {#each endBoards as end (end.board)}
              <li class="board">
                <TransitSignboard lines={[end.board]} small />
                <span>{end.ends}</span>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <details>
        <summary>About this route</summary>
        <p>{route.description}</p>
        {#if route.directionNote}<p>{route.directionNote}</p>{/if}
        {#if geometryNote}<p>{geometryNote}</p>{/if}
        {#if ridingNotes.length > 0}
          <ul class="tips">
            {#each ridingNotes as note (note)}<li>{note}</li>{/each}
          </ul>
        {/if}
        {#if kind === "campus"}<p>{TRANSIT_DATA_CREDIT}</p>{/if}
      </details>

      <div class="links">
        <Button
          kind="secondary"
          size="small"
          onclick={() => void copyLink(getJeepneyRouteShareUrl(route.id))}
        >
          Copy link
        </Button>
        <Button
          kind="secondary"
          size="small"
          href="/api/transit-map"
          target="_blank"
        >
          Printable map
        </Button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .route,
  section {
    display: grid;
    gap: 0.75rem;
  }

  section {
    gap: 0.5rem;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  h2 {
    flex: 1;
    min-width: 0;
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  header button {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.625rem;
    border-radius: 50%;
    cursor: pointer;
  }

  header button:focus-visible,
  summary:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  h3,
  summary {
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  p,
  .board span,
  .tips {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .times {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
    gap: 0.5rem;
  }

  .times li {
    padding: 0.625rem 0.5rem;
    border-radius: 0.5rem;
    background: var(--theme-soft);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
    gap: 0.5rem;
  }

  .board {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
  }

  summary {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    cursor: pointer;
  }

  details p + p,
  .tips {
    margin-top: 0.5rem;
  }

  .tips {
    padding-left: 1.125rem;
    list-style: disc;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
</style>
