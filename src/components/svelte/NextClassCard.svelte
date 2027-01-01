<script lang="ts">
  import { onMount } from "svelte";
  import {
    directionsStore,
    locationStore,
    plannerStore,
    sidebarStore,
    termStore,
  } from "@lib/store.svelte";
  import { formatDuration } from "@lib/campus-route";
  import { findNextClass, manilaMinutes } from "@lib/today-agenda";
  import { routeToday } from "@lib/today-route";
  import { getRoomCoords } from "@lib/local/data/utils";
  import { walkSeconds } from "@lib/travel-graph/walk-time";
  import DesignIcon from "./DesignIcon.svelte";
  import Button from "./ui/Button.svelte";
  import Card from "./ui/Card.svelte";

  let now = $state(new Date());
  onMount(() => {
    const timer = setInterval(() => (now = new Date()), 30000);
    return () => clearInterval(timer);
  });
  const minutesNow = $derived(manilaMinutes(now));
  const next = $derived(
    findNextClass(
      plannerStore.activePlan?.sections ?? [],
      termStore.activeTerm,
      now,
    ),
  );
  const startsIn = $derived.by(() => {
    if (!next || next.startMin === minutesNow) return "Now";
    return `In ${formatDuration((next.startMin - minutesNow) * 60)}`;
  });

  let coords = $state<Awaited<ReturnType<typeof getRoomCoords>> | null>(null);
  $effect(() => {
    const room = next?.roomCode;
    coords = null;
    if (!room) return;
    let stale = false;
    getRoomCoords(room)
      .then((value) => {
        if (!stale) coords = value;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });

  /** Only with a location already on hand: this card never asks for one. */
  let walk = $state<number | null>(null);
  $effect(() => {
    const from = locationStore.coords;
    const to = coords;
    walk = null;
    if (!from || !to) return;
    let stale = false;
    walkSeconds(from, to)
      .then((value) => {
        if (!stale) walk = value;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });
  const place = $derived(
    next?.roomCode
      ? walk === null
        ? next.roomCode
        : `${next.roomCode}, ${formatDuration(walk)} walk`
      : "Room TBA",
  );

  function openDirections() {
    if (!next || !coords) return;
    sidebarStore.changeOpened("map");
    locationStore.requestLocation();
    void directionsStore.open(
      {
        lat: coords[1],
        lng: coords[0],
        label: next.roomCode ?? next.courseCode,
        roomCode: next.roomCode ?? undefined,
      },
      locationStore.coords
        ? {
            lat: locationStore.coords[1],
            lng: locationStore.coords[0],
            label: "Your location",
          }
        : null,
    );
  }

  async function openRoute() {
    if (await routeToday()) sidebarStore.changeOpened("map");
  }
</script>

{#if next}
  <Card class="next-class" aria-label="Next class">
    <p class="when">
      <span class="starts">{startsIn}</span>
      Next class, {next.timeLabel.split(" – ")[0]}
    </p>
    <div>
      <h2>{next.courseCode} {next.type} {next.section}</h2>
      <p class="place">{place}</p>
    </div>
    <div class="actions">
      {#if coords}
        <div class="main">
          <Button
            aria-label={`Get directions to ${next.roomCode}`}
            onclick={openDirections}
          >
            {#snippet icon()}<DesignIcon name="directions" />{/snippet}
            Directions
          </Button>
        </div>
      {/if}
      <Button
        kind="secondary"
        aria-label="Show today’s class route"
        onclick={openRoute}
      >
        {#snippet icon()}<DesignIcon name="route" />{/snippet}
        Route
      </Button>
    </div>
  </Card>
{/if}

<style>
  .when {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.5rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .starts {
    padding: 0.25rem 0.625rem;
    border-radius: 0.5rem;
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
    font-weight: 600;
    line-height: 1.3;
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  .place {
    margin-top: 0.125rem;
    color: var(--theme-text-muted);
    line-height: 1.4;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
  }

  .main {
    display: grid;
    flex: 1;
  }

  @media (min-width: 64rem) {
    h2 {
      font-size: 1.625rem;
      line-height: 1.2;
    }
  }
</style>
