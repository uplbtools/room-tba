<script lang="ts">
  /**
   * The sheet while on the way (#966): what is left, and the one button that
   * moves the trip on ("I’m here", "I’m on the jeep", "I got off"). The step
   * itself is the banner on top (NavigationBanner).
   */
  import { onMount } from "svelte";
  import {
    directionsStore,
    locationStore,
    plannerStore,
    queryStore,
    termStore,
    YOUR_LOCATION_LABEL,
  } from "@lib/store.svelte";
  import { formatDistance, formatDuration } from "@lib/campus-route";
  import { findRoom } from "@lib/local/data/utils";
  import { suggest } from "@lib/suggest";
  import type { RoomData } from "@lib/types";
  import { expandCampusAbbreviations } from "@lib/place-facts";
  import { findNextClass, formatClock } from "@lib/today-agenda";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import { navigationState as nav } from "./navigation-state.svelte";

  onMount(() => nav.reset);

  const journey = $derived(nav.journey);
  const step = $derived(nav.step);
  const ride = $derived.by(() => {
    const leg = step && journey?.legs[step.legIndex];
    return leg?.kind === "ride" ? leg : null;
  });
  const walkAfter = $derived.by(() => {
    const leg = step && journey?.legs[step.legIndex + 1];
    return leg?.kind === "walk" ? leg : null;
  });
  const walkInstead = $derived(
    directionsStore.journeys.find((option) => option.kind === "walk"),
  );

  const arrival = $derived(
    new Date(Date.now() + nav.remainingSeconds * 1000).toLocaleTimeString(
      "en-PH",
      { hour: "numeric", minute: "2-digit" },
    ),
  );

  const roomCode = $derived(directionsStore.destination?.roomCode);
  let room = $state<RoomData | null>(null);
  let roomNote = $state<string | null | undefined>(undefined);
  $effect(() => {
    const code = roomCode;
    roomNote = undefined;
    if (!code) return;
    let stale = false;
    void findRoom(code).then((found) => {
      if (stale) return;
      room = found ?? null;
      roomNote = found?.directions?.trim() || null;
    });
    return () => {
      stale = true;
    };
  });
  const nextClass = $derived(
    findNextClass(
      plannerStore.activePlan?.sections ?? [],
      termStore.activeTerm,
      new Date(),
    ),
  );

  function openRoom() {
    const code = roomCode;
    directionsStore.close();
    if (!code) return;
    queryStore.updateQuery({ type: "result", category: "room", value: code });
    queryStore.inputValue = code;
  }

  /** Whoever just found the room knows best how to. */
  function helpOthers() {
    if (!room) return openRoom();
    suggest({
      kind: "directions",
      entityType: "room",
      id: room.id,
      version: room.version,
      name: room.code,
      detail: [room.code, room.building?.name].filter(Boolean).join(", "),
    });
  }

  function takeWalk() {
    if (!walkInstead) return;
    nav.reset();
    directionsStore.select(walkInstead.id);
  }

  function reroute() {
    const coords = locationStore.coords;
    if (!coords) return;
    nav.reset();
    void directionsStore.setOrigin(
      { lat: coords[1], lng: coords[0], label: YOUR_LOCATION_LABEL },
      false,
    );
  }
</script>

{#snippet exit()}
  <Button
    kind="secondary"
    aria-label="Exit navigation"
    onclick={() => directionsStore.stopNavigation()}
  >
    {#snippet icon()}<DesignIcon name="close" />{/snippet}
    Exit
  </Button>
{/snippet}

{#if directionsStore.navigating && journey}
  <div class="nav" data-sheet-peek-end>
    {#if nav.arrived}
      <div role="status" aria-live="polite">
        {#if !roomCode}
          <h2>You’ve arrived</h2>
        {:else if roomNote === undefined}
          <p class="main">Looking up how to find it…</p>
        {:else}
          <p class="main">
            {roomNote
              ? expandCampusAbbreviations(roomNote)
              : "We don’t have directions inside this building yet. Check the signs or ask someone nearby."}
          </p>
        {/if}
        {#if nextClass && nextClass.roomCode === roomCode}
          <p>{nextClass.courseCode} starts at {formatClock(nextClass.startMin)}</p>
        {/if}
      </div>
      <div class="actions">
        <Button onclick={directionsStore.close}>
          {#snippet icon()}<DesignIcon name="check" />{/snippet}
          Done
        </Button>
        {#if roomCode}
          <Button kind="secondary" onclick={roomNote ? openRoom : helpOthers}>
            {#snippet icon()}<DesignIcon name="edit" />{/snippet}
            {roomNote ? "Not right?" : "Help others find it"}
          </Button>
        {/if}
      </div>
    {:else if nav.offRoute}
      <Notice
        warn
        icon="info"
        title={`You look about ${formatDistance(nav.offRouteMeters)} off the route.`}
      />
      <h2>{formatDuration(nav.remainingSeconds)} left</h2>
      <div class="actions">
        <Button onclick={reroute}>
          {#snippet icon()}<DesignIcon name="route" />{/snippet}
          New route
        </Button>
        <Button kind="secondary" onclick={() => (nav.keepRoute = true)}>
          Keep this one
        </Button>
      </div>
      <div class="actions">{@render exit()}</div>
    {:else if step?.kind === "board" && ride}
      <div role="status" aria-live="polite">
        <h2>Usually about {formatDuration(ride.waitSeconds)}</h2>
        <p>We can’t see where jeeps are right now.</p>
      </div>
      <div class="actions">
        <Button onclick={nav.advance}>
          {#snippet icon()}<DesignIcon name="check" />{/snippet}
          I’m on the jeep
        </Button>
        {#if walkInstead}
          <Button kind="secondary" onclick={takeWalk}>
            {#snippet icon()}<DesignIcon name="walk" />{/snippet}
            Walk instead
          </Button>
        {/if}
      </div>
      <div class="actions">{@render exit()}</div>
    {:else}
      <div role="status" aria-live="polite">
        <h2>
          {step?.kind === "alight" ? "About " : ""}{formatDuration(
            nav.remainingSeconds,
          )} left
        </h2>
        <p class="main">
          {step?.kind === "alight"
            ? walkAfter
              ? `Then a ${formatDistance(walkAfter.meters)} walk`
              : `Arrives about ${arrival}`
            : `${formatDistance(nav.remainingMeters)}, arrives about ${arrival}`}
        </p>
        {#if !locationStore.coords}
          <p>
            Waiting for your location. The planned time shows until it comes in.
          </p>
        {/if}
      </div>
      <div class="actions">
        <Button onclick={nav.advance}>
          {#snippet icon()}<DesignIcon name="check" />{/snippet}
          {step?.kind === "alight" ? "I got off" : "I’m here"}
        </Button>
        {@render exit()}
      </div>
    {/if}
  </div>

  {#if nav.steps.length > 1 && !nav.arrived}
    <section aria-labelledby="nav-steps">
      <h3 id="nav-steps">All steps</h3>
      <ol aria-label="Steps">
        {#each nav.steps as item, index (index)}
          <li
            class:current={index === nav.stepIndex}
            class:done={index < nav.stepIndex}
            aria-current={index === nav.stepIndex ? "step" : undefined}
          >
            <DesignIcon
              name={item.kind === "walk"
                ? "walk"
                : item.kind === "board"
                  ? "jeepney"
                  : "flag"}
            />
            <span><strong>{item.text}</strong>{item.detail}</span>
          </li>
        {/each}
      </ol>
    </section>
  {/if}
{/if}

<style>
  .nav,
  section {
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
    margin-top: 0.25rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .main {
    color: var(--theme-text);
    font-size: 1rem;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
  }

  .actions :global(.button) {
    flex: 1 1 0;
  }

  li {
    display: flex;
    gap: 0.75rem;
    padding-block: 0.5rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  li strong {
    display: block;
    color: var(--theme-text);
    font-weight: 600;
  }

  .done strong {
    color: inherit;
  }

  .current {
    margin-inline: -0.625rem;
    padding-inline: 0.625rem;
    border-radius: 0.5rem;
    background: var(--theme-accent-soft);
  }
</style>
