<script lang="ts">
  import { manilaClock } from "@lib/place-facts";
  import {
    classTypeName,
    DAY_NAMES,
    slotLabel,
    slotsOnDay,
    type DaySlot,
  } from "@lib/room-day";
  import { queryStore } from "@lib/store.svelte";
  import { formatClock } from "@lib/today-agenda";
  import type { ClassMapValue } from "@lib/types";
  import Chip from "@ui/ui/Chip.svelte";

  type Props = {
    classes: ClassMapValue[];
    now: Date;
    /** On a break nothing is done or happening now. */
    inSession: boolean;
  };

  let { classes, now, inSession }: Props = $props();

  const clock = $derived(manilaClock(now));
  // Sunday only when something meets then.
  const days = $derived(
    DAY_NAMES.slice(0, slotsOnDay(classes, 6).length > 0 ? 7 : 6),
  );
  let picked = $state<number | null>(null);
  const day = $derived(picked ?? Math.min(clock.dayIndex, days.length - 1));
  const slots = $derived(slotsOnDay(classes, day));
  /** Classes the schedule gives no time for. */
  const untimed = $derived(
    classes.filter((row) =>
      DAY_NAMES.every((_, i) => slotsOnDay([row], i).length === 0),
    ),
  );

  function progress(slot: DaySlot): "done" | "now" | null {
    if (!inSession || day !== clock.dayIndex) return null;
    if (slot.endMin <= clock.minutes) return "done";
    return slot.startMin <= clock.minutes ? "now" : null;
  }

  function openCourse(row: ClassMapValue | undefined) {
    if (!row?.courseCode) return;
    queryStore.updateQuery({
      type: "result",
      category: "class",
      value: row.courseCode,
    });
    queryStore.inputValue = row.courseCode;
  }
</script>

<div class="days" role="group" aria-label="Day">
  {#each days as name, i (name)}
    <Chip active={day === i} aria-label={name} onclick={() => (picked = i)}>
      {name.slice(0, 3)}
    </Chip>
  {/each}
</div>
{#if slots.length > 0}
  <ul aria-label={`Classes on ${DAY_NAMES[day]}`}>
    {#each slots as slot (`${slot.startMin}-${slot.endMin}`)}
      {@const when = progress(slot)}
      <li class={when}>
        <button type="button" onclick={() => openCourse(slot.classes[0])}>
          <span class="time">
            <strong>{formatClock(slot.startMin).slice(0, -3)}</strong>
            {formatClock(slot.endMin)}
          </span>
          <span class="class">
            <strong>{slotLabel(slot)}</strong>
            <span>
              {when === "done"
                ? "Done"
                : when === "now"
                  ? "Happening now"
                  : classTypeName(slot.classes[0]?.type ?? null)}
            </span>
          </span>
        </button>
      </li>
    {/each}
  </ul>
{:else}
  <p>No classes on {DAY_NAMES[day]}.</p>
{/if}
{#if untimed.length > 0}
  <p>
    Time not posted yet: {untimed
      .map((row) => `${row.courseCode} ${row.section ?? ""}`.trim())
      .join(", ")}
  </p>
{/if}

<style>
  .days {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  .days :global(button) {
    padding-inline: 0.6875rem;
  }

  li {
    border-bottom: 1px solid var(--theme-line);
  }

  li:last-child,
  li:has(+ .now),
  .now {
    border-bottom-color: transparent;
  }

  li button {
    display: flex;
    gap: 0.875rem;
    box-sizing: border-box;
    width: 100%;
    padding-block: 0.5rem;
    font-size: 0.875rem;
    line-height: 1.4;
    text-align: left;
    cursor: pointer;
  }

  li button:hover {
    background: var(--theme-soft);
  }

  li button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .now button {
    padding-inline: 0.625rem;
    border-radius: 0.5rem;
    background: var(--theme-accent-soft);
  }

  .time {
    flex: 0 0 4.125rem;
    padding-top: 0.125rem;
    color: var(--theme-text-muted);
    white-space: nowrap;
  }

  .class {
    min-width: 0;
    color: var(--theme-text-muted);
  }

  strong {
    display: block;
    color: var(--theme-text);
    font-weight: 600;
    line-height: 1.3;
  }

  .class strong {
    font-size: 1rem;
    overflow-wrap: anywhere;
  }

  .done strong {
    color: inherit;
  }

  .now .class span {
    color: var(--theme-accent-text);
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }
</style>
