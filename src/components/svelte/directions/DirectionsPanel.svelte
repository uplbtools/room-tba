<script lang="ts">
  /**
   * The trip under the From / To card (#966): how long the chosen way takes,
   * its steps, Start, and the other ways there.
   *
   * The map stays live behind this panel — see BottomSheet, which no longer
   * lays a dismiss scrim over the map strip.
   */
  import { untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import {
    directionsStore,
    locationStore,
    mapStore,
    toastStore,
    YOUR_LOCATION_LABEL,
  } from "@lib/store.svelte";
  import { formatDistance, formatDuration } from "@lib/campus-route";
  import { darkenForWhiteText } from "@lib/color-contrast";
  import { getGoogleMapsPinUrl } from "@lib/google-maps-links";
  import { onlineStatus } from "@lib/stores/online-status.svelte";
  import type { Journey, RideLeg } from "@lib/travel-graph/journey";
  import { MAX_DIRECTIONS_WAYPOINTS } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import Row from "@ui/ui/Row.svelte";
  import MapPicker from "./MapPicker.svelte";
  import NavigationBar from "./NavigationBar.svelte";
  import TripChoices from "./TripChoices.svelte";
  import TripSteps from "./TripSteps.svelte";
  import { fitDirectionsRoute } from "./fit-route";
  import { JEEPNEY_FARE_NOTE } from "@constants/jeepney-routes";

  /** Web: a computer is for planning, so it shares the trip instead. */
  const web = new MediaQuery("min-width: 64rem");

  const journeys = $derived(directionsStore.journeys);
  const selected = $derived(directionsStore.selected);
  const stops = $derived(directionsStore.waypoints);

  /** Clock time the rider actually arrives: the "how long till" answer. */
  function arrivalLabel(seconds: number): string {
    return new Date(Date.now() + seconds * 1000).toLocaleTimeString("en-PH", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function rideLegs(journey: Journey): RideLeg[] {
    return journey.legs.filter((leg): leg is RideLeg => leg.kind === "ride");
  }

  const title = $derived.by(() => {
    if (!selected) return "";
    if (selected.kind === "transit") {
      return `About ${formatDuration(selected.seconds)} by jeep`;
    }
    return stops.length > 0
      ? `${formatDuration(selected.seconds)} walk, ${formatDistance(selected.meters)}`
      : `${formatDuration(selected.seconds)} walk`;
  });

  /** One block per part of the trip, as wide as it is long. */
  const parts = $derived.by(() => {
    if (!selected) return [];
    const out: { kind: "walk" | "wait" | "ride"; seconds: number; color?: string }[] =
      [];
    for (const leg of selected.legs) {
      if (leg.kind === "walk") {
        if (leg.seconds >= 30) out.push({ kind: "walk", seconds: leg.seconds });
        continue;
      }
      out.push({ kind: "wait", seconds: leg.waitSeconds });
      out.push({
        kind: "ride",
        seconds: leg.seconds - leg.waitSeconds,
        color: darkenForWhiteText(leg.color),
      });
    }
    return out;
  });

  const placeNames = $derived([
    ...stops.map((stop) => stop.label),
    directionsStore.destination?.label ?? "your destination",
  ]);

  /** Under the title: what the trip is made of, or why it is the pick. */
  const note = $derived.by(() => {
    if (!selected) return null;
    if (selected.kind === "transit") return null;
    if (stops.length > 0) {
      const walks = selected.legs.filter((leg) => leg.kind === "walk");
      return walks.length === placeNames.length
        ? walks
            .map(
              (leg, i) =>
                `${i > 0 ? "then " : ""}${formatDuration(leg.seconds)} to ${placeNames[i]}`,
            )
            .join(", ")
        : null;
    }
    if (selected.id !== directionsStore.fastestId) return null;
    return journeys.some((journey) => journey.kind === "transit")
      ? "Walking is fastest."
      : "Walking is fastest. No jeep route saves time here.";
  });

  const others = $derived(
    journeys.filter((journey) => journey.id !== selected?.id),
  );

  function otherTitle(journey: Journey): string {
    return `${formatDuration(journey.seconds)} ${journey.kind === "walk" ? "walk" : "by jeep"}`;
  }

  function otherDetail(journey: Journey): string {
    if (journey.kind === "walk") return formatDistance(journey.meters);
    return [
      rideLegs(journey)
        .map((leg) => leg.routeName)
        .join(", then "),
      journey.fare && `₱${journey.fare.regular}`,
    ]
      .filter(Boolean)
      .join(", ");
  }

  /** Choosing a field's place: the list for that end replaces the trip. */
  const choosing = $derived.by((): "origin" | "destination" | null => {
    if (directionsStore.picking) return directionsStore.picking;
    if (!directionsStore.destination) return "destination";
    return directionsStore.phase === "planning" && !directionsStore.origin
      ? "origin"
      : null;
  });

  function pickOnMap(end: "origin" | "destination") {
    directionsStore.beginPick(end);
    directionsStore.beginMapPick();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      toastStore.show("Link copied.", "success");
    } catch {
      toastStore.show("Couldn’t copy the link.", "error");
    }
  }

  /** Fit once per plan shape so open/replan/add-stop reframes both ends. */
  let lastFittedKey: string | null = null;
  let fitTimer: ReturnType<typeof setTimeout> | null = null;
  $effect(() => {
    const journey = selected;
    const phase = directionsStore.phase;
    const navigating = directionsStore.navigating;
    const stopCount = directionsStore.waypoints.length;
    const dest = directionsStore.destination;
    if (phase !== "ready" || !journey || navigating) return;
    const fitKey = `${journey.id}:${journey.meters}:${stopCount}:${dest?.lat}:${dest?.lng}`;
    if (lastFittedKey === fitKey) return;
    lastFittedKey = fitKey;
    // Sheet peek animates in; measure after it settles or padding is stale.
    if (fitTimer) clearTimeout(fitTimer);
    fitTimer = setTimeout(() => {
      fitTimer = null;
      untrack(() => fitDirectionsRoute());
    }, 180);
  });

  /**
   * The chip fires before the GPS watch has a fix, so the first plan often has
   * no origin. Replan when coordinates land, and again when they move far
   * enough to matter — a drifting fix must not re-run Dijkstra every tick.
   */
  const REPLAN_THRESHOLD_METERS = 25;
  /**
   * Plain `let`, not `$state`: this is bookkeeping the effect both reads and
   * writes, and as reactive state it would retrigger the very effect that set
   * it.
   */
  let plannedFrom: [number, number] | null = null;

  $effect(() => {
    // Only the GPS fix is a tracked dependency. Everything below is read and
    // written inside untrack, because replan() writes back to
    // directionsStore.origin/destination/phase — tracking those here would
    // make the effect retrigger itself (effect_update_depth_exceeded).
    const coords = locationStore.coords;
    if (!coords) {
      untrack(() => {
        // The fix is gone (off campus, denied): drop the route from the old one.
        if (!plannedFrom || directionsStore.originFixed) return;
        plannedFrom = null;
        void directionsStore.setOrigin(null, false);
      });
      return;
    }

    untrack(() => {
      // A start point the rider chose wins over the blue dot.
      if (directionsStore.originFixed) return;
      const here = {
        lat: coords[1],
        lng: coords[0],
        label: YOUR_LOCATION_LABEL,
      };
      const destination = directionsStore.destination;
      if (!destination) {
        // Opened from the home screen: the From field shows the fix.
        directionsStore.origin = here;
        return;
      }

      if (plannedFrom) {
        const movedMeters = Math.hypot(
          (coords[0] - plannedFrom[0]) *
            111_320 *
            Math.cos((coords[1] * Math.PI) / 180),
          (coords[1] - plannedFrom[1]) * 111_320,
        );
        if (movedMeters < REPLAN_THRESHOLD_METERS) return;
      }

      plannedFrom = [coords[0], coords[1]];
      void directionsStore.replan(here, destination);
    });
  });

  function flyToStop(coordinate: [number, number] | undefined) {
    if (!coordinate) return;
    mapStore.mapInstance?.flyTo({ center: coordinate, zoom: 18, duration: 800 });
  }
</script>

<section class="directions" aria-label="Directions">
  {#if directionsStore.navigating}
    <NavigationBar />
  {:else if directionsStore.pickingOnMap}
    <MapPicker />
  {:else if choosing === "destination"}
    <h2>Where to?</h2>
    <TripChoices end="destination" />
    {@render mapButton("destination")}
  {:else if choosing === "origin"}
    {#if locationStore.failure}
      <div role="status">
        <h2>Where are you starting from?</h2>
        <p>{locationStore.failure} You can also pick a place.</p>
      </div>
      <TripChoices end="origin" />
      <Button onclick={() => pickOnMap("origin")}>
        {#snippet icon()}<DesignIcon name="pin" />{/snippet}
        Choose starting point
      </Button>
      <div data-sheet-peek-end class="grid">
        <Button
          kind="secondary"
          onclick={() => {
            locationStore.requestLocation();
            void directionsStore.setOrigin(null, false);
          }}
        >
          {#snippet icon()}<DesignIcon name="retry" />{/snippet}
          Try my location again
        </Button>
      </div>
    {:else}
      <div role="status">
        <h2>Start from</h2>
        {#if locationStore.isTracking && !directionsStore.picking}
          <p>Waiting for your location. You can also pick a place.</p>
        {/if}
      </div>
      <TripChoices end="origin" />
      {@render mapButton("origin")}
    {/if}
  {:else if directionsStore.phase === "planning"}
    <p role="status">Finding the best ways there…</p>
  {:else if directionsStore.phase === "error"}
    <div role="status">
      <h2>Couldn’t load the campus paths</h2>
      <p>
        Check your connection and try again. The place is still marked on the
        map.
      </p>
    </div>
    <div class="pair" data-sheet-peek-end>
      <Button onclick={() => void directionsStore.refresh()}>
        {#snippet icon()}<DesignIcon name="retry" />{/snippet}
        Try again
      </Button>
      <Button kind="secondary" onclick={directionsStore.close}>
        {#snippet icon()}<DesignIcon name="close" />{/snippet}
        Close
      </Button>
    </div>
  {:else if !selected}
    {@const startOutside = directionsStore.status === "origin-off-network"}
    {@const outside =
      startOutside || directionsStore.status === "destination-off-network"}
    <div role="status">
      <h2>
        {outside
          ? `That ${startOutside ? "start" : "place"} is outside our map`
          : "No path found"}
      </h2>
      <p>
        {outside
          ? "We only map campus paths, so we can’t plan this trip yet."
          : "No campus path in our map connects these two. It may still be walkable."}
      </p>
    </div>
    <Button
      onclick={() => pickOnMap(startOutside ? "origin" : "destination")}
    >
      {#snippet icon()}<DesignIcon name="pin" />{/snippet}
      Choose {startOutside ? "a start" : "a place"} on campus
    </Button>
    {#if directionsStore.destination}
      <div class="grid" data-sheet-peek-end>
        <Button
          kind="secondary"
          href={getGoogleMapsPinUrl(
            directionsStore.destination.lat,
            directionsStore.destination.lng,
            directionsStore.destination.label,
          )}
          target="_blank"
        >
          {#snippet icon()}<DesignIcon name="external" />{/snippet}
          Open in Google Maps
        </Button>
      </div>
    {/if}
  {:else}
    {#if !onlineStatus.online}
      <Notice
        icon="info"
        title="You’re offline. Walking directions still work."
      />
    {/if}
    <div>
      <h2 class="big">{title}</h2>
      {#if selected.kind === "transit" || stops.length === 0}
        <p class="arrive">
          {formatDistance(selected.meters)}, arrives about {arrivalLabel(
            selected.seconds,
          )}
        </p>
      {/if}
      {#if note && stops.length === 0}<p>{note}</p>{/if}
    </div>
    {#if parts.length > 1}
      <ul class="bar" aria-label="Parts of the trip">
        {#each parts as part, i (i)}
          <li
            class={part.kind}
            style:flex-grow={Math.max(part.seconds, 120)}
            style:background={part.color}
          >
            <DesignIcon
              name={part.kind === "walk"
                ? "walk"
                : part.kind === "wait"
                  ? "clock"
                  : "jeepney"}
              size={16}
            />
            <span class="sr-only">{part.kind}</span>
            {formatDuration(part.seconds)}
          </li>
        {/each}
      </ul>
    {/if}
    {#if note && stops.length > 0}<p>{note}</p>{/if}
    {#if selected.kind === "transit"}
      <TripSteps
        journey={selected}
        places={placeNames}
        roomCode={directionsStore.destination?.roomCode}
        onstop={flyToStop}
      />
    {/if}
    <div class="pair" data-sheet-peek-end>
      {#if web.current}
        <Button onclick={copyLink}>
          {#snippet icon()}<DesignIcon name="copy" />{/snippet}
          Copy link
        </Button>
      {:else}
        <Button onclick={() => directionsStore.startNavigation()}>
          {#snippet icon()}<DesignIcon name="start" />{/snippet}
          Start
        </Button>
      {/if}
      {#if stops.length < MAX_DIRECTIONS_WAYPOINTS}
        <Button kind="secondary" onclick={directionsStore.beginAddStop}>
          {#snippet icon()}<DesignIcon name="plus" />{/snippet}
          Add stop
        </Button>
      {/if}
    </div>
    {#if others.length > 0}
      <section aria-labelledby="other-ways">
        <h3 id="other-ways">Other ways</h3>
        <ul>
          {#each others as journey (journey.id)}
            <Row title={otherTitle(journey)} detail={otherDetail(journey)}>
              {#snippet icon()}
                <DesignIcon
                  name={journey.kind === "walk" ? "walk" : "jeepney"}
                  size={22}
                />
              {/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label={`See the way that takes ${otherTitle(journey)}`}
                  onclick={() => directionsStore.select(journey.id)}
                >
                  See
                </Button>
              {/snippet}
            </Row>
          {/each}
        </ul>
      </section>
    {/if}
    <p class="small">
      Times are estimates. We can’t see where jeeps are right now.
      {#if selected.kind === "transit"}
        {selected.fare
          ? JEEPNEY_FARE_NOTE
          : "Town jeep fares depend on distance, so ask the driver."}
      {/if}
    </p>
  {/if}
</section>

{#snippet mapButton(end: "origin" | "destination")}
  <div class="grid" data-sheet-peek-end>
    <Button kind="secondary" onclick={() => pickOnMap(end)}>
      {#snippet icon()}<DesignIcon name="pin" />{/snippet}
      Pick on the map
    </Button>
  </div>
{/snippet}

<style>
  .directions {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  h2 + p {
    margin-top: 0.25rem;
  }

  .arrive {
    color: var(--theme-text);
    font-size: 1rem;
  }

  .arrive + p {
    margin-top: 0.25rem;
  }

  .small {
    font-size: 0.75rem;
  }

  .grid {
    display: grid;
  }

  .pair {
    display: flex;
    gap: 0.5rem;
  }

  .pair :global(.button) {
    flex: 1 1 0;
  }

  .bar {
    display: flex;
    gap: 0.25rem;
  }

  .bar li {
    display: inline-flex;
    flex: 1 0 auto;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-height: 2.375rem;
    padding-inline: 0.5rem;
    border: 1px solid transparent;
    border-radius: 0.5rem;
    background: var(--theme-soft);
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .bar:not(:has(.ride)) li {
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
  }

  .bar .wait {
    border: 1px dashed var(--theme-line-strong);
    background: none;
  }

  .bar .ride {
    color: #fff;
  }

  @media (min-width: 64rem) {
    .directions {
      gap: 0.875rem;
    }

    .big {
      font-size: 1.625rem;
      line-height: 1.2;
    }
  }
</style>
