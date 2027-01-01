<script lang="ts">
  import { clearMapFilter } from "@lib/map-filters";
  import Button from "@ui/ui/Button.svelte";
  import Chip from "@ui/ui/Chip.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import LoadingIndicator from "@ui/LoadingIndicator.svelte";
  import { getAppData } from "@lib/context";
  import { formatCampusRange } from "@lib/event-time";
  import {
    appBootstrapStore,
    queryStore,
    sidePanelStore,
  } from "@lib/store.svelte";
  import { campusListState } from "@lib/campus-list-state";
  import { onlineStatus } from "@lib/stores/online-status.svelte";
  import type { EventData } from "@lib/types";
  import EventResult from "./EventResult.svelte";

  /** Past events start folded to this many; the rest are a tap away. */
  const PAST_PREVIEW = 5;
  const campusDate = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", ...options });
  const MONTH = campusDate({ month: "short" });
  const DAY = campusDate({ day: "numeric" });

  const appData = getAppData();
  const { events, loaded } = $derived(appData());
  // Skeleton while campus data is still loading behind the map; offline with
  // nothing saved says so instead of "no events yet".
  const eventsState = $derived(
    campusListState({
      count: events?.length ?? 0,
      loaded,
      phase: appBootstrapStore.phase,
      online: onlineStatus.online,
    }),
  );

  const upcomingEvents = $derived.by(() => {
    if (!loaded) return [];
    return events
      .filter(
        (event) => event.status === "active" || event.status === "upcoming",
      )
      .sort((a, b) => a.occurrenceStartsAt.localeCompare(b.occurrenceStartsAt));
  });

  const pastEvents = $derived.by(() => {
    if (!loaded) return [];
    return events
      .filter((event) => event.status === "past")
      .sort((a, b) => b.occurrenceStartsAt.localeCompare(a.occurrenceStartsAt));
  });

  let showAllPast = $state(false);
  const visiblePast = $derived(
    showAllPast ? pastEvents : pastEvents.slice(0, PAST_PREVIEW),
  );

  let past = $state(false);
  const shown = $derived(past ? visiblePast : upcomingEvents);

  function openEvent(event: EventData) {
    queryStore.updateQuery({
      category: "event",
      type: "result",
      value: event.title,
      eventSlug: event.slug,
    });
    queryStore.inputValue = event.title;
    sidePanelStore.openPanel({
      type: "search-result",
      component: EventResult,
    });
  }
</script>

<div class="events">
  <PanelHeader
    title="Campus events"
    detail="Times are in Manila time"
    onclose={clearMapFilter}
  />
  {#if eventsState === "loading" || !loaded}
    <p><LoadingIndicator label="Loading campus events…" /></p>
    <!-- Header LoadingIndicator already announces the load; empty label keeps
         the skeleton out of the accessibility tree. -->
    <EntitySkeleton variant="events" label="" />
  {:else}
    <div class="tabs" role="group" aria-label="Which events">
      <Chip active={!past} onclick={() => (past = false)}>Upcoming</Chip>
      {#if pastEvents.length > 0}
        <Chip active={past} onclick={() => (past = true)}>Past</Chip>
      {/if}
    </div>
    {#if shown.length > 0}
      <ul>
        {#each shown as event (event.id)}
          {@const start = new Date(event.occurrenceStartsAt)}
          {@const place =
            event.locations.find((location) => location.isPrimary) ??
            event.locations[0]}
          <li>
            <button
              type="button"
              aria-label={`Open ${event.title} details`}
              onclick={() => openEvent(event)}
            >
              <span class="date">
                <small>{MONTH.format(start)}</small>{DAY.format(start)}
              </span>
              <span>
                <strong>{event.title}</strong>
                <span class="meta">
                  {event.status === "active" ? "Happening now, " : ""}{[
                    formatCampusRange(
                      event.occurrenceStartsAt,
                      event.occurrenceEndsAt,
                    ),
                    place?.resolvedLabel,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
      {#if past && pastEvents.length > PAST_PREVIEW}
        <Button
          kind="secondary"
          aria-expanded={showAllPast}
          onclick={() => (showAllPast = !showAllPast)}
        >
          {showAllPast
            ? "Show fewer"
            : `Show all ${pastEvents.length} past events`}
        </Button>
      {/if}
    {:else}
      <p>
        {eventsState === "offline"
          ? "Events aren’t available offline yet. Connect to the internet once and they’ll be saved on this device."
          : "No upcoming campus events right now. Check back soon."}
      </p>
    {/if}
  {/if}
</div>

<style>
  .events {
    display: grid;
    gap: 0.75rem;
  }

  .tabs {
    display: flex;
    gap: 0.5rem;
  }

  p,
  .meta {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  li button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding-block: 0.625rem;
    text-align: left;
    cursor: pointer;
  }

  li button:hover strong {
    color: var(--theme-accent-text);
  }

  li button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .date {
    display: grid;
    flex: none;
    place-content: center;
    width: 3rem;
    height: 3.25rem;
    border-radius: 0.5rem;
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
  }

  .date small {
    font-size: 0.75rem;
    font-weight: 600;
  }

  strong {
    display: block;
    font-weight: 600;
    line-height: 1.3;
  }
</style>
