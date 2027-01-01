<script lang="ts">
  import { findNextClass, buildAgenda, manilaMinutes } from "@lib/today-agenda";
  import { formatClock } from "@lib/today-agenda";
  import { findRoom } from "@lib/local/data/utils";
  import { recentPlaces, savedPlaces } from "@lib/saved-places.svelte";
  import {
    directionsStore,
    locationStore,
    plannerStore,
    termStore,
    YOUR_LOCATION_LABEL,
    type DirectionsEndpoint,
  } from "@lib/store.svelte";
  import { isDateWithinTerm } from "@lib/term-calendar";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** One-tap answers for a trip's empty end: class, saved and recent places. */
  type Props = { end: "origin" | "destination" };

  let { end }: Props = $props();

  type Choice = {
    title: string;
    detail: string;
    icon: string;
    pick: () => void;
  };

  /** Enough to cover the usual trip without becoming a list to read. */
  const MAX_PLACES = 2;

  const now = new Date();
  const sections = $derived(plannerStore.activePlan?.sections ?? []);
  const classChoice = $derived.by(() => {
    const term = termStore.activeTerm;
    if (term && !isDateWithinTerm(term, now)) return null;
    if (end === "destination") {
      const next = findNextClass(sections, term, now);
      return next?.roomCode
        ? {
            code: next.roomCode,
            detail: `Next class, ${next.courseCode} at ${formatClock(next.startMin)}`,
          }
        : null;
    }
    const minutes = manilaMinutes(now);
    const last = buildAgenda(sections, { now, days: 1 })[0]
      ?.entries.filter((entry) => entry.endMin <= minutes)
      .at(-1);
    return last?.roomCode
      ? { code: last.roomCode, detail: "Your previous class" }
      : null;
  });

  function take(endpoint: DirectionsEndpoint) {
    // Nothing armed (the field lost focus): this list still fills its end.
    if (end === "origin") void directionsStore.setOrigin(endpoint);
    else void directionsStore.setDestination(endpoint);
  }

  async function takeRoom(code: string) {
    const building = (await findRoom(code))?.building;
    if (building?.lat == null || building.lon == null) return;
    take({
      lat: building.lat,
      lng: building.lon,
      label: code,
      roomCode: end === "destination" ? code : undefined,
    });
  }

  function takeMyLocation() {
    const coords = locationStore.coords;
    if (!coords) locationStore.requestLocation();
    void directionsStore.setOrigin(
      coords
        ? { lat: coords[1], lng: coords[0], label: YOUR_LOCATION_LABEL }
        : null,
      false,
    );
  }

  const other = $derived(
    end === "origin" ? directionsStore.destination : directionsStore.origin,
  );
  const choices = $derived.by((): Choice[] => {
    const out: Choice[] = [];
    if (end === "origin" && !locationStore.failure) {
      out.push({
        title: YOUR_LOCATION_LABEL,
        detail: locationStore.coords
          ? "Where you are now"
          : "Needs location access",
        icon: "locate",
        pick: takeMyLocation,
      });
    }
    const room = classChoice;
    if (room) {
      out.push({
        title: room.code,
        detail: room.detail,
        icon: "class",
        pick: () => void takeRoom(room.code),
      });
    }
    const saved = savedPlaces.items.map((place) => ({
      place,
      detail: "Saved place",
      icon: "star",
    }));
    const recent = recentPlaces.items.map((place) => ({
      place,
      detail: "Recent",
      icon: "clock",
    }));
    const seen = new Set([room?.code, other?.label]);
    for (const { place, detail, icon } of end === "origin"
      ? [...saved, ...recent]
      : [...recent, ...saved]) {
      if (place.lat == null || place.lon == null || seen.has(place.label)) {
        continue;
      }
      seen.add(place.label);
      const { lat, lon, label, category } = place;
      out.push({
        title: label,
        detail,
        icon,
        pick: () =>
          take({
            lat,
            lng: lon,
            label,
            roomCode: category === "room" ? label : undefined,
          }),
      });
      if (seen.size >= MAX_PLACES + 2) break;
    }
    return out;
  });
</script>

{#if choices.length > 0}
  <ul aria-label={end === "origin" ? "Start from" : "Go to"}>
    {#each choices as choice (choice.title)}
      <Row title={choice.title} detail={choice.detail}>
        {#snippet icon()}<DesignIcon name={choice.icon} size={22} />{/snippet}
        {#snippet trailing()}
          <Button
            kind="soft"
            size="small"
            aria-label={end === "origin"
              ? `Start from ${choice.title}`
              : `Go to ${choice.title}`}
            onclick={choice.pick}
          >
            {end === "origin" ? "Use" : "Go"}
          </Button>
        {/snippet}
      </Row>
    {/each}
  </ul>
{/if}
