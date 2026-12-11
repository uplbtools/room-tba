<script lang="ts">
  import {
    classTypeDisplayLabel,
    isNoRoomNeededClassType,
    NO_ASSIGNED_ROOM_LABEL,
  } from "@lib/amis/room-scheduled-types";
  import {
    groupClassesByOffering,
    offeringGroupKey,
  } from "@lib/class-offering-groups";
  import type { ClassOfferingGroup } from "@lib/class-offering-groups";
  import {
    describeProbableLocation,
    type ProbableLocation,
  } from "@lib/probable-location";
  import ClassRoomSuggest from "./ClassRoomSuggest.svelte";
  import type { ClassMapValue } from "@lib/types";
  import { plannerStore, queryStore, toastStore } from "@lib/store.svelte";

  interface Props {
    classes: ClassMapValue[];
    currentRoomCode?: string | null;
  }

  const { classes, currentRoomCode = null }: Props = $props();

  // Thesis-style offerings go last so they don't read as rooms missing data.
  const groups = $derived(
    groupClassesByOffering(classes).sort(
      (a, b) => Number(isNoRoomNeededGroup(a)) - Number(isNoRoomNeededGroup(b)),
    ),
  );

  function isNoRoomNeededGroup(group: ClassOfferingGroup): boolean {
    return group.sections.every(
      (s) => !s.roomCode && isNoRoomNeededClassType(s.type),
    );
  }

  function openRoom(roomCode: string | null | undefined) {
    if (!roomCode) return;
    queryStore.updateQuery({
      type: "result",
      category: "room",
      value: roomCode,
    });
    queryStore.inputValue = roomCode;
  }

  function formatSchedule(schedule: string[] | null): string {
    if (!schedule?.length) return "Schedule TBA";
    return schedule.join(", ");
  }

  function nstpComponent(courseCode: string, section: string): string | null {
    if (!/^NSTP\s*[12]$/i.test(courseCode.trim())) return null;
    const code = section.trim().toUpperCase();
    if (/^RO[12]/.test(code)) return "ROTC";
    if (/^FLR\d/.test(code) || /^[A-Z]+L\d+$/.test(code)) return "LTS";
    if (/^[A-Z]+C\d+$/.test(code)) return "CWTS";
    return "Component unclear";
  }

  /** Select the guessed room, department org or building; Map.svelte handles the camera. */
  function showProbableLocation(probable: ProbableLocation) {
    const target = probable.roomCode
      ? { category: "room" as const, value: probable.roomCode }
      : probable.orgName
        ? { category: "organization" as const, value: probable.orgName }
        : probable.buildingName
          ? { category: "building" as const, value: probable.buildingName }
          : null;
    if (!target) return;
    queryStore.updateQuery({ type: "result", ...target });
    queryStore.inputValue = target.value;
  }

  function planKey(group: ClassOfferingGroup): string | null {
    if (group.key.startsWith("__solo__")) return null;
    return offeringGroupKey(group.courseCode, group.section);
  }

  function togglePlan(group: ClassOfferingGroup) {
    const key = planKey(group);
    if (!key) return;
    if (plannerStore.addedKeys.has(key)) {
      plannerStore.removeOffering(group.courseCode, group.section);
    } else {
      plannerStore.addOffering(group.sections);
      toastStore.show(
        `${group.courseCode} ${group.section} added to ${plannerStore.activePlan?.label ?? "plan"}`,
        "success",
      );
    }
  }
</script>

<div class="class-list">
  {#each groups as group (group.key)}
    {@const component = nstpComponent(group.courseCode, group.section)}
    <section
      class="class-offering"
      class:class-offering--multi={group.sections.length > 1}
      aria-label="{group.courseCode} section {group.section}"
    >
      <header class="class-offering__header">
        <div class="class-offering__heading">
          <div class="class-offering__title">{group.courseCode}</div>
          {#if planKey(group)}
            {@const added = plannerStore.addedKeys.has(planKey(group) ?? "")}
            <button
              type="button"
              class="class-offering__plan"
              class:class-offering__plan--added={added}
              onclick={() => togglePlan(group)}
            >
              {added ? "In plan ✓" : "Add to plan"}
            </button>
          {/if}
        </div>
        {#if group.courseTitle}
          <div class="class-offering__subtitle">{group.courseTitle}</div>
        {/if}
        <div class="class-offering__section">
          Section {group.section}
          {#if component}
            <span
              class="class-offering__component"
              title="Inferred from section code"
            >
              {component}
            </span>
          {/if}
        </div>
      </header>

      <div class="class-offering__sections">
        {#each group.sections as sectionClass (sectionClass.id)}
          {@const showRoomLink =
            sectionClass.roomCode &&
            (!currentRoomCode || sectionClass.roomCode !== currentRoomCode)}
          <article class="class-section-row">
            <div class="class-section-row__main">
              <div class="class-section-row__type">
                {classTypeDisplayLabel(sectionClass.type)}
                {#if showRoomLink && sectionClass.roomCode}
                  <span class="class-section-row__room">
                    in {sectionClass.roomCode}
                  </span>
                {:else if !sectionClass.roomCode && isNoRoomNeededClassType(sectionClass.type)}
                  <span class="class-section-row__room class-section-row__room--unassigned">
                    (no room needed)
                  </span>
                {:else if !sectionClass.roomCode}
                  <span class="class-section-row__room class-section-row__room--unassigned">
                    ({NO_ASSIGNED_ROOM_LABEL})
                  </span>
                {/if}
              </div>
              <div class="class-section-row__schedule">
                {formatSchedule(sectionClass.schedule)}
              </div>
              {#if !sectionClass.roomCode && sectionClass.probableLocation}
                {@const probable = sectionClass.probableLocation}
                <div class="class-section-row__probable">
                  <span>{describeProbableLocation(probable)}</span>
                  {#if probable.roomCode || probable.orgName || probable.buildingName}
                    <button
                      type="button"
                      class="class-section-row__probable-pin"
                      aria-label={`Show probable location of ${group.courseCode} ${group.section} on the map`}
                      onclick={() => showProbableLocation(probable)}
                    >
                      Show on map
                    </button>
                  {/if}
                </div>
              {/if}
              {#if !sectionClass.roomCode && sectionClass.type && !isNoRoomNeededClassType(sectionClass.type)}
                <ClassRoomSuggest
                  {sectionClass}
                  guessRoomCode={sectionClass.probableLocation?.roomCode ?? null}
                />
              {/if}
            </div>
            {#if showRoomLink && sectionClass.roomCode}
              <button
                type="button"
                class="class-section-row__open"
                onclick={() => openRoom(sectionClass.roomCode)}
              >
                Open room
              </button>
            {/if}
          </article>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .class-list {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    margin: 0.5rem 0;
  }

  .class-offering {
    border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
    border-radius: 0.5rem;
    background: var(--theme-surface, hsl(0, 0%, 98%));
    overflow: hidden;
  }

  .class-offering--multi {
    border-color: var(--theme-accent-border, hsl(5, 35%, 82%));
    box-shadow: inset 3px 0 0 hsl(5, 53%, 42%);
  }

  .class-offering__header {
    padding: 0.625rem 0.75rem 0.375rem;
    border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 92%));
  }

  .class-offering__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .class-offering__title {
    font-weight: 600;
    font-size: 0.9375rem;
    color: var(--theme-text, #111);
  }

  .class-offering__plan {
    flex-shrink: 0;
    border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
    border-radius: 999px;
    background: var(--theme-surface, white);
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.25rem 0.625rem;
    cursor: pointer;
  }

  .class-offering__plan:hover {
    background: var(--theme-accent-soft, hsl(5, 53%, 96%));
  }

  .class-offering__plan--added {
    background: var(--theme-accent-fill, hsl(5, 53%, 32%));
    border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
    color: white;
  }

  .class-offering__plan--added:hover {
    background: var(--theme-accent-fill, hsl(5, 53%, 26%));
  }

  .class-offering__subtitle {
    margin-top: 0.125rem;
    color: var(--theme-text-2, #555);
    font-size: 0.8125rem;
    line-height: 1.35;
  }

  .class-offering__section {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem;
    margin-top: 0.25rem;
    color: var(--theme-text-2, #777);
    font-size: 0.75rem;
  }

  .class-offering__component {
    border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
    border-radius: 999px;
    background: var(--theme-accent-soft, hsl(5, 53%, 96%));
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.125rem 0.5rem;
  }

  .class-offering__sections {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    padding: 0.5rem 0.75rem 0.625rem;
  }

  .class-section-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0.625rem;
    border-radius: 0.375rem;
    background: var(--theme-surface, white);
    border: 1px solid var(--theme-border, hsl(0, 0%, 92%));
  }

  .class-section-row__main {
    min-width: 0;
    flex: 1;
  }

  .class-section-row__type {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--theme-text, #222);
  }

  .class-section-row__room {
    margin-left: 0.25rem;
    font-weight: 500;
    color: var(--theme-text-2, #666);
  }

  .class-section-row__room--unassigned {
    font-weight: 400;
    font-style: italic;
  }

  .class-section-row__schedule {
    margin-top: 0.125rem;
    font-size: 0.75rem;
    color: var(--theme-text-2, #555);
    line-height: 1.35;
  }

  /* Hedged Room TBA hint (#846) — subdued on purpose; the room link stays the
     primary affordance. */
  .class-section-row__probable {
    margin-top: 0.25rem;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.5rem;
    row-gap: 0.125rem;
    font-size: 0.6875rem;
    color: var(--theme-text-2, #777);
    line-height: 1.4;
  }

  .class-section-row__probable-pin {
    border: none;
    background: none;
    padding: 0.125rem 0;
    font-size: 0.6875rem;
    font-weight: 500;
    color: var(--theme-text-2, #777);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }

  .class-section-row__probable-pin:hover {
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
  }

  .class-section-row__open {
    flex-shrink: 0;
    border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
    border-radius: 999px;
    background: var(--theme-surface, white);
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.25rem 0.625rem;
    cursor: pointer;
  }

  .class-section-row__open:hover {
    background: var(--theme-accent-soft, hsl(5, 53%, 96%));
  }
</style>
