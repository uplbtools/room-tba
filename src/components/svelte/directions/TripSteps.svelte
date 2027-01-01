<script lang="ts">
  import { formatDistance, formatDuration } from "@lib/campus-route";
  import type { Journey, RideLeg } from "@lib/travel-graph/journey";
  import DesignIcon from "@ui/DesignIcon.svelte";

  /** Wait, ride, get off, walk: a jeep trip as a short timeline. */
  type Props = {
    journey: Journey;
    /** The trip's stops and end, in order, to name each walk. */
    places: string[];
    roomCode?: string;
    /** Show a stop on the map ([lng, lat]). */
    onstop?: (coordinate: [number, number] | undefined) => void;
  };

  let { journey, places, roomCode, onstop }: Props = $props();

  /** Boarding right at the start (or getting off at the end) is no walk. */
  const MIN_WALK_METERS = 15;

  type Step = {
    icon: string;
    title: string;
    detail?: string;
    color?: string;
    at?: [number, number];
    between?: string[];
  };

  const rides = $derived(
    journey.legs.filter((leg): leg is RideLeg => leg.kind === "ride"),
  );

  const steps = $derived.by((): Step[] => {
    const out: Step[] = [];
    let placeIndex = 0;
    journey.legs.forEach((leg, i) => {
      if (leg.kind === "walk") {
        const next = journey.legs[i + 1];
        const target =
          next?.kind === "ride"
            ? `${next.boardStopName} stop`
            : (places[placeIndex++] ?? places.at(-1) ?? "your destination");
        if (leg.meters < MIN_WALK_METERS) return;
        out.push({
          icon: "walk",
          title: `Walk ${formatDuration(leg.seconds)} to ${target}`,
          detail: formatDistance(leg.meters),
          at: leg.coordinates.at(-1),
        });
        return;
      }
      const name = `${leg.routeName}${leg.directionLabel ? ` (${leg.directionLabel})` : ""}`;
      const hops = leg.stopCount - 1;
      out.push({
        icon: "clock",
        title: `Wait at ${leg.boardStopName}`,
        detail: `About ${formatDuration(leg.waitSeconds)}. Board the ${name} jeep.`,
        at: leg.coordinates[0],
      });
      out.push({
        icon: "jeepney",
        title: `Ride ${hops} stop${hops === 1 ? "" : "s"}`,
        detail: [
          `About ${formatDuration(leg.seconds - leg.waitSeconds)}.`,
          leg.fare &&
            `₱${leg.fare.regular}, or ₱${leg.fare.discounted} student, senior, PWD`,
        ]
          .filter(Boolean)
          .join(" "),
        color: leg.color,
        between: leg.stopNames.slice(1, -1),
      });
      out.push({
        icon: "flag",
        title: `Get off at ${leg.alightStopName}`,
        at: leg.coordinates.at(-1),
      });
    });
    if (roomCode) out.push({ icon: "stairs", title: `Find ${roomCode}` });
    return out;
  });
</script>

<ol aria-label="Trip steps">
  {#each steps as step, i (i)}
    <li style:--leg={step.color}>
      <span class="rail" aria-hidden="true">
        <DesignIcon name={step.icon} />
        {#if i < steps.length - 1}<span class:ride={step.color}></span>{/if}
      </span>
      <div>
        {#if step.at}
          <button
            type="button"
            title="Show on the map"
            onclick={() => onstop?.(step.at)}>{step.title}</button
          >
        {:else}
          <strong>{step.title}</strong>
        {/if}
        {#if step.detail}<p>{step.detail}</p>{/if}
        {#if step.between?.length}
          <details>
            <summary>
              {step.between.length} stop{step.between.length === 1 ? "" : "s"} in
              between
            </summary>
            <ol>
              {#each step.between as name, n (n)}<li class="name">{name}</li>{/each}
            </ol>
          </details>
        {/if}
      </div>
    </li>
  {/each}
</ol>
{#if rides.length > 1 && journey.fare}
  <p class="total">
    Both rides cost ₱{journey.fare.regular}, or ₱{journey.fare.discounted}
    student, senior, PWD.
  </p>
{/if}

<style>
  li {
    display: flex;
    gap: 0.75rem;
  }

  .rail {
    display: flex;
    flex: 0 0 1.5rem;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    color: var(--theme-text-muted);
  }

  li[style] .rail {
    color: color-mix(in srgb, var(--leg, currentColor) 80%, var(--theme-text));
  }

  .rail > span:last-child:not(:first-child) {
    flex: 1;
    width: 2px;
    min-height: 0.25rem;
    border-radius: 2px;
    background: var(--theme-line);
  }

  .rail > .ride:last-child {
    width: 4px;
    background: var(--leg);
  }

  li > div {
    flex: 1;
    min-width: 0;
    padding-bottom: 0.625rem;
  }

  li:last-child > div {
    padding-bottom: 0;
  }

  strong,
  button {
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  button {
    text-align: left;
    cursor: pointer;
  }

  button:hover {
    text-decoration: underline;
  }

  button:focus-visible,
  summary:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  p,
  details {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  summary {
    padding-block: 0.25rem;
    color: var(--theme-accent-text);
    font-weight: 600;
    cursor: pointer;
  }

  .name {
    padding-block: 0.125rem;
  }
</style>
