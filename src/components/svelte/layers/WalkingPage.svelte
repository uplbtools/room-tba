<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { WALK_LIMITS } from "@constants/travel-modes";
  import { CAMPUS_DEFAULT_CAMERA } from "@constants/map-terrain";
  import { formatDuration } from "@lib/campus-route";
  import { directionsTo } from "@lib/directions-to";
  import { getRoomCoords } from "@lib/local/data/utils";
  import {
    locationStore,
    mapStore,
    mapToolsStore,
    plannerStore,
    termStore,
    travelTimeStore,
  } from "@lib/store.svelte";
  import { findNextClass } from "@lib/today-agenda";
  import { walkSeconds } from "@lib/travel-graph/walk-time";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PlaceSheetTabs from "@ui/controls/PlaceSheetTabs.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";
  import PlacePicker from "./PlacePicker.svelte";

  let { onclose }: { onclose: () => void } = $props();

  const phone = new MediaQuery("max-width: 47.99rem");
  let listing = $state(false);

  function startFromMe() {
    const coords = locationStore.coords;
    if (coords) {
      travelTimeStore.setOrigin(coords[1], coords[0], "Your location");
      waiting = false;
      return;
    }
    waiting = true;
    locationStore.requestLocation();
  }
  /** Asked for the location; start as soon as it arrives. */
  let waiting = $state(false);
  $effect(() => {
    if (waiting && locationStore.coords) startFromMe();
  });

  const limit = $derived(travelTimeStore.limit);
  const reached = $derived(
    travelTimeStore.reached.filter((place) => place.minutes <= limit),
  );
  const inReach = $derived(
    (["building", "dorm"] as const)
      .flatMap((kind) => {
        const n = reached.filter((place) => place.kind === kind).length;
        return n === 0 ? [] : [`${n} ${kind}${n === 1 ? "" : "s"}`];
      })
      .join(" and ") || "No building or dorm",
  );
  const areas = $derived(WALK_LIMITS.filter((minutes) => minutes <= limit));

  // The next class, seen from here.
  const next = $derived(
    findNextClass(
      plannerStore.activePlan?.sections ?? [],
      termStore.activeTerm,
      new Date(),
    ),
  );
  let room = $state<{ at: [number, number]; walk: number | null } | null>(null);
  $effect(() => {
    const code = next?.roomCode;
    const origin = travelTimeStore.origin;
    room = null;
    if (!code || !origin) return;
    let stale = false;
    (async () => {
      const at = await getRoomCoords(code);
      if (!at) return;
      const walk = await walkSeconds([origin.lng, origin.lat], [at[0], at[1]]);
      if (!stale) room = { at: [at[0], at[1]], walk };
    })().catch(() => {});
    return () => {
      stale = true;
    };
  });
  const classWalk = $derived(
    room?.walk == null
      ? ""
      : `, ${formatDuration(room.walk)} walk${room.walk > limit * 60 ? `, farther than ${limit} min` : ""}`,
  );
</script>

{#snippet rows(places: typeof reached)}
  <ul class="places">
    {#each places as place (`${place.kind}:${place.name}`)}
      <li>
        <DesignIcon name={place.kind} size={22} />
        <span>{place.name}</span>
        <strong>{place.minutes} min</strong>
      </li>
    {/each}
  </ul>
{/snippet}

{#if travelTimeStore.status === "outside"}
  <PanelHeader title="No campus paths here" {onclose} />
  <p>
    Room TBA only knows the walkways on and around campus. Choose a point
    closer in.
  </p>
  <Button
    onclick={() => {
      travelTimeStore.origin = null;
      travelTimeStore.choosing = true;
      mapStore.mapInstance?.flyTo({
        center: CAMPUS_DEFAULT_CAMERA.center,
        zoom: CAMPUS_DEFAULT_CAMERA.zoom,
      });
    }}
  >
    {#snippet icon()}<DesignIcon name="locate" />{/snippet}
    Back to campus
  </Button>
{:else if travelTimeStore.choosing || !travelTimeStore.origin}
  <PanelHeader title="Where are you starting from?" {onclose} />
  <PlacePicker
    onpick={(place) =>
      travelTimeStore.setOrigin(place.lat, place.lng, place.label)}
  />
  <Button onclick={startFromMe}>
    {#snippet icon()}<DesignIcon name="locate" />{/snippet}
    Use my location
  </Button>
  <p role={waiting ? "status" : undefined}>
    {waiting && !locationStore.failure
      ? "Finding you…"
      : "Or tap any spot on the map."}
  </p>
{:else if listing}
  <PanelHeader
    title={`Within ${limit} minutes`}
    detail={inReach}
    onclose={() => (listing = false)}
  />
  {@render rows(reached)}
{:else}
  <PanelHeader title="Walking time" {onclose} />
  <div class="start">
    <DesignIcon name="pin" size={22} />
    <div>
      <strong>{travelTimeStore.origin.label}</strong>
      <p>Starting point</p>
    </div>
    <Button
      kind="soft"
      size="small"
      aria-label="Change the starting point"
      onclick={() => (travelTimeStore.choosing = true)}
    >
      Change
    </Button>
  </div>
  {#if travelTimeStore.status === "error"}
    <Notice
      icon="offline"
      title="Couldn’t load the campus paths"
      detail="Check your connection, then try again."
    />
    <Button onclick={() => (travelTimeStore.attempt += 1)}>
      {#snippet icon()}<DesignIcon name="retry" />{/snippet}
      Try again
    </Button>
  {:else}
    <PlaceSheetTabs
      label="How long to walk"
      tabs={WALK_LIMITS.map((minutes) => ({
        id: String(minutes),
        label: `${minutes} min`,
      }))}
      active={String(limit)}
      onselect={(id) => (travelTimeStore.limit = Number(id) as typeof limit)}
    />
    <div class="reach" role="status">
      {#if travelTimeStore.status === "loading"}
        <strong>Finding what’s in reach…</strong>
      {:else}
        <strong>{inReach} in reach</strong>
      {/if}
      <ul class="key">
        {#each areas as minutes, i (minutes)}
          <li><span class="area-{minutes}"></span>{i * 5}–{minutes} min</li>
        {/each}
      </ul>
    </div>
    {#if !phone.current}
      {@render rows(reached.slice(0, 5))}
    {/if}
    {#if next?.roomCode && room}
      <ul>
        <Row
          title={`Next: ${next.courseCode} ${next.type} ${next.section}`}
          detail={`${next.roomCode}${classWalk}`}
        >
          {#snippet icon()}<DesignIcon name="class" size={22} />{/snippet}
          {#snippet trailing()}
            <Button
              kind="soft"
              size="small"
              aria-label={`Go to ${next.roomCode}`}
              onclick={() => {
                const at = room?.at;
                if (!at) return;
                mapToolsStore.close();
                void directionsTo({
                  lat: at[1],
                  lng: at[0],
                  label: next.roomCode ?? "",
                  roomCode: next.roomCode ?? undefined,
                });
              }}
            >
              Go
            </Button>
          {/snippet}
        </Row>
      </ul>
    {/if}
    {#if reached.length > (phone.current ? 0 : 5)}
      <Button kind="secondary" onclick={() => (listing = true)}>
        {#snippet icon()}<DesignIcon name="list" />{/snippet}
        {phone.current ? "See the list" : "See all"}
      </Button>
    {/if}
  {/if}
{/if}

<style>
  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  strong {
    font-weight: 600;
    line-height: 1.3;
  }

  .start {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .start div {
    flex: 1;
    min-width: 0;
  }

  .reach {
    display: grid;
    gap: 0.5rem;
    font-size: 0.875rem;
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.875rem;
    color: var(--theme-text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .key li {
    display: flex;
    align-items: center;
    gap: 0.375rem;
  }

  .key span {
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
    background: var(--theme-pin-class);
  }

  /* As strong as each area is on the map. */
  .area-5 {
    opacity: 0.35;
  }

  .area-10 {
    opacity: 0.19;
  }

  .area-15 {
    opacity: 0.1;
  }

  .places li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.9375rem;
    font-size: 1rem;
    line-height: 1.4;
  }

  .places li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  .places span {
    flex: 1;
    min-width: 0;
  }

  .places strong {
    font-size: 0.875rem;
  }
</style>
