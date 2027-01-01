<script lang="ts">
  import {
    groupByLecture,
    type ClassUnit,
  } from "@lib/class-offering-groups";
  import { isNoRoomNeededClassType } from "@lib/amis/room-scheduled-types";
  import { parseDays, parseScheduleTime } from "@lib/schedule-renderer";
  import { classTypeName, DAY_NAMES } from "@lib/room-day";
  import { describeProbableLocation } from "@lib/probable-location";
  import { plannerStore, queryStore, toastStore } from "@lib/store.svelte";
  import { formatShortTimeRange } from "@lib/today-agenda";
  import { trackOverlay } from "@lib/track-overlay.svelte";
  import type { ClassMapValue } from "@lib/types";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import ClassRoomSuggest from "@ui/room/ClassRoomSuggest.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";

  /** A course's lectures, and the page for the one a student opens. */
  type Props = {
    title: string;
    classes: ClassMapValue[];
    onclose: () => void;
  };

  let { title, classes, onclose }: Props = $props();

  /** Labs shown on a lecture's card before "See all". */
  const FIRST_CHOICES = 2;

  const units = $derived(groupByLecture(classes));
  const labCount = $derived(
    units.reduce((sum, unit) => sum + unit.choices.length, 0),
  );
  const courseTitle = $derived(
    units.find((unit) => unit.courseTitle)?.courseTitle ?? null,
  );
  const detail = $derived(
    [
      courseTitle && `${courseTitle}.`,
      [
        count(units.length, choiceless ? "section" : "lecture"),
        labCount > 0 && count(labCount, choiceName(units)),
      ]
        .filter(Boolean)
        .join(", "),
    ]
      .filter(Boolean)
      .join(" "),
  );
  const choiceless = $derived(labCount === 0);

  let openKey = $state<string | null>(null);
  const keyOf = (unit: ClassUnit) => `${unit.courseCode}::${unit.section}`;
  const opened = $derived(
    units.find((unit) => keyOf(unit) === openKey) ??
      // One plain section: nothing to choose between, so show it at once.
      (units.length === 1 ? units[0] : undefined),
  );
  trackOverlay(
    "class-page",
    () => openKey !== null,
    () => (openKey = null),
  );

  let chosen = $state<string | null>(null);
  $effect(() => {
    const unit = opened;
    chosen = unit
      ? (unit.choices.find((choice) =>
          plannerStore.addedKeys.has(`${unit.courseCode}::${choice.section}`),
        )?.section ?? null)
      : null;
  });

  const planned = $derived(
    opened
      ? [opened.section, ...opened.choices.map((choice) => choice.section)].filter(
          (section) =>
            plannerStore.addedKeys.has(`${opened.courseCode}::${section}`),
        )
      : [],
  );
  const upToDate = $derived(
    planned.length > 0 && (chosen === null || planned.includes(chosen)),
  );

  function count(n: number, one: string) {
    return `${n} ${one}${n === 1 ? "" : "s"}`;
  }

  function choiceName(list: ClassUnit[]): string {
    const types = new Set(
      list.flatMap((unit) =>
        unit.choices.flatMap((choice) => choice.rows.map((row) => row.type)),
      ),
    );
    return types.size === 1 ? classTypeName([...types][0]).toLowerCase() : "lab";
  }

  /** "Wed and Fri", then "4:00–5:00 PM", per meeting. */
  function meetings(row: ClassMapValue) {
    return (row.schedule ?? []).flatMap((entry) => {
      const parsed = parseScheduleTime(entry);
      if (!parsed) return [];
      return [
        {
          days: parseDays(parsed.days ?? "").map((i) => DAY_NAMES[i]),
          time: formatShortTimeRange(parsed.startMinutes, parsed.endMinutes),
        },
      ];
    });
  }

  function roomName(row: ClassMapValue): string {
    if (row.roomCode) return row.roomCode;
    return isNoRoomNeededClassType(row.type) ? "No room needed" : "Room TBA";
  }

  /** "Wed, Fri 4:00–5:00 PM, EAA LH" */
  function summary(row: ClassMapValue): string {
    const when = meetings(row)
      .map(
        ({ days, time }) =>
          `${days.map((day) => day.slice(0, 3)).join(", ")} ${time}`,
      )
      .join("; ");
    return `${when || "Time TBA"}, ${roomName(row)}`;
  }

  /** "Lecture, Wed and Fri" */
  function heading(row: ClassMapValue): string {
    const days = meetings(row).flatMap((meeting) => meeting.days);
    const names =
      days.length > 1 ? days.map((day) => day.slice(0, 3)).join(" and ") : days[0];
    return [classTypeName(row.type), names].filter(Boolean).join(", ");
  }

  function nstpComponent(unit: ClassUnit): string | null {
    if (!/^NSTP\s*[12]$/i.test(unit.courseCode.trim())) return null;
    const code = unit.section.trim().toUpperCase();
    if (/^RO[12]/.test(code)) return "ROTC";
    if (/^FLR\d/.test(code) || /^[A-Z]+L\d+$/.test(code)) return "LTS";
    if (/^[A-Z]+C\d+$/.test(code)) return "CWTS";
    return "Component unclear";
  }

  function openRoom(code: string) {
    queryStore.updateQuery({ type: "result", category: "room", value: code });
    queryStore.inputValue = code;
  }

  function showGuess(row: ClassMapValue) {
    const guess = row.probableLocation;
    const target = guess?.roomCode
      ? { category: "room" as const, value: guess.roomCode }
      : guess?.orgName
        ? { category: "organization" as const, value: guess.orgName }
        : guess?.buildingName
          ? { category: "building" as const, value: guess.buildingName }
          : null;
    if (!target) return;
    queryStore.updateQuery({ type: "result", ...target });
    queryStore.inputValue = target.value;
  }

  function addToPlan(unit: ClassUnit) {
    if (planned.length > 0) {
      plannerStore.removeOffering(unit.courseCode, unit.section);
      if (upToDate) {
        toastStore.show(`${unit.courseCode} ${unit.section} removed.`, "info");
        return;
      }
    }
    plannerStore.addOffering([
      ...unit.main,
      ...(unit.choices.find((choice) => choice.section === chosen)?.rows ?? []),
    ]);
    toastStore.show(
      `${unit.courseCode} ${unit.section} added to ${plannerStore.activePlan?.label ?? "your plan"}`,
      "success",
    );
  }

  const addLabel = $derived.by(() => {
    if (upToDate) return "In your plan. Remove";
    if (!chosen || !opened) return "Add to my plan";
    return `Add ${opened.section} and ${chosen} to my plan`;
  });
</script>

{#snippet line(row: ClassMapValue, name: string)}
  <span class="text">
    <strong>{name}</strong>
    <span>{summary(row)}</span>
  </span>
{/snippet}

{#if opened}
  {@const component = nstpComponent(opened)}
  <PanelHeader
    title={`${opened.courseCode} ${opened.section}`}
    detail={[opened.courseTitle, component].filter(Boolean).join(", ") ||
      undefined}
    parent={units.length > 1
      ? {
          label: `All ${opened.courseCode} classes`,
          onclick: () => (openKey = null),
        }
      : undefined}
    {onclose}
  />
  {#each opened.main as row (row.id)}
    <div class="row">
      <span class="text">
        <strong>{heading(row)}</strong>
        <span>
          {meetings(row)
            .map((meeting) => meeting.time)
            .join("; ") || "Time TBA"}{row.roomCode ||
          isNoRoomNeededClassType(row.type)
            ? `, ${roomName(row)}`
            : ""}
        </span>
      </span>
      {#if row.roomCode}
        {@const code = row.roomCode}
        <Button
          kind="soft"
          size="small"
          aria-label={`Go to ${code}`}
          onclick={() => openRoom(code)}
        >
          Go
        </Button>
      {/if}
    </div>
    {#if !row.roomCode && !isNoRoomNeededClassType(row.type)}
      <Notice
        icon="clock"
        title="Room not assigned yet"
        detail={row.probableLocation
          ? describeProbableLocation(row.probableLocation)
          : "The schedule says TBA. We’ll show it here once it’s posted."}
      />
      {#if row.probableLocation?.roomCode || row.probableLocation?.orgName || row.probableLocation?.buildingName}
        <Button
          kind="secondary"
          aria-label={`Show probable location of ${opened.courseCode} ${opened.section} on the map`}
          onclick={() => showGuess(row)}
        >
          {#snippet icon()}<DesignIcon name="map-line" />{/snippet}
          Show on map
        </Button>
      {/if}
      {#if row.type}
        <ClassRoomSuggest
          sectionClass={row}
          guessRoomCode={row.probableLocation?.roomCode ?? null}
        />
      {/if}
    {/if}
  {/each}
  {#if opened.choices.length > 0}
    <section aria-labelledby="pick-section">
      <h3 id="pick-section">Pick a {choiceName([opened])}</h3>
      <ul>
        {#each opened.choices as choice (choice.section)}
          {@const on = chosen === choice.section}
          <li class:on>
            {@render line(
              choice.rows[0],
              `${classTypeName(choice.rows[0].type)} ${choice.section}`,
            )}
            <Button
              kind={on ? "primary" : "soft"}
              size="small"
              aria-pressed={on}
              aria-label={`${on ? "Chosen" : "Choose"} ${choice.section}`}
              onclick={() => (chosen = on ? null : choice.section)}
            >
              {on ? "Chosen" : "Choose"}
            </Button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
  <Button
    kind={upToDate ? "secondary" : "primary"}
    onclick={() => addToPlan(opened)}
  >
    {#snippet icon()}<DesignIcon
        name={upToDate ? "check" : "planner-line"}
      />{/snippet}
    {addLabel}
  </Button>
{:else}
  <PanelHeader {title} {detail} {onclose} />
  {#each units as unit (keyOf(unit))}
    <article aria-label={`${unit.courseCode} ${unit.section}`}>
      {#each unit.main as row, i (row.id)}
        <div class="row">
          {@render line(row, `${classTypeName(row.type)} ${unit.section}`)}
          {#if i === 0}
            <Button
              kind="soft"
              size="small"
              aria-label={`Open ${unit.courseCode} ${unit.section}`}
              onclick={() => (openKey = keyOf(unit))}
            >
              Open
            </Button>
          {/if}
        </div>
      {/each}
      {#each unit.choices.slice(0, FIRST_CHOICES) as choice (choice.section)}
        <div class="row">
          {@render line(
            choice.rows[0],
            `${classTypeName(choice.rows[0].type)} ${choice.section}`,
          )}
        </div>
      {/each}
      {#if unit.choices.length > FIRST_CHOICES}
        <button
          type="button"
          class="more"
          onclick={() => (openKey = keyOf(unit))}
        >
          See all {count(unit.choices.length, choiceName([unit]))}
        </button>
      {/if}
    </article>
  {/each}
{/if}

<style>
  article {
    padding: 0.375rem 0.875rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
  }

  .row,
  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding-block: 0.5rem;
  }

  article > :not(:last-child),
  li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  .text {
    flex: 1;
    min-width: 0;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .text > span {
    display: block;
  }

  strong {
    display: block;
    color: var(--theme-text);
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  /* The picked lab is outlined, not only filled, so color is not the sign. */
  li.on,
  li.on:not(:last-child) {
    padding-inline: 0.625rem;
    border: 2px solid var(--theme-accent-text);
    border-radius: 0.5rem;
  }

  .more {
    min-height: 2.75rem;
    color: var(--theme-accent-text);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .more:hover {
    text-decoration: underline;
  }

  .more:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
