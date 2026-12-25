<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import Copy from "@lucide/svelte/icons/copy";
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";
  import { debounce } from "es-toolkit";
  import {
    groupClassesByOffering,
    offeringGroupKey,
    type ClassOfferingGroup,
  } from "@lib/class-offering-groups";
  import { fetchAllClasses } from "@lib/classes-api";
  import { toastStore as toast } from "@lib/store.svelte";
  import { formatScheduleShort, formatSectionType } from "@lib/planner/format";
  import {
    evaluateOfferingsForGroup,
    formatOfferingShareText,
    sharedCoursesToAlign,
    type Busy,
    type OfferingGroupFit,
  } from "@lib/planner/friends";
  import type { GroupMemberView } from "@lib/planner/group-view";
  import type { ClassMapValue } from "@lib/types";

  type Props = {
    code: string;
    termId: number;
    members: GroupMemberView[];
    addedKeys: Set<string>;
    plannedCourses: Set<string>;
    onToggle: (offering: ClassOfferingGroup) => Promise<void>;
    onPreview: (blocks: Busy[]) => void;
  };
  const {
    code,
    termId,
    members,
    addedKeys,
    plannedCourses,
    onToggle,
    onPreview,
  }: Props = $props();

  let query = $state("");
  let courseCode = $state("");
  let expanded = $state(false);
  let previewKey = $state<string | null>(null);
  let rows = $state.raw<ClassMapValue[] | null>(null);
  let failed = $state(false);

  const search = debounce(pick, 250);

  const ranked = $derived(
    evaluateOfferingsForGroup(
      groupClassesByOffering(rows ?? []).filter(
        (o) => !o.key.startsWith("__solo__"),
      ),
      members,
    ),
  );
  const shown = $derived(expanded ? ranked : ranked.slice(0, 6));

  async function pick(value: string) {
    const wanted = value.trim();
    courseCode = wanted;
    expanded = false;
    previewKey = null;
    onPreview([]);
    rows = null;
    failed = false;
    if (!wanted) return;
    try {
      const found = await fetchAllClasses({ termId, courseCodePrefix: wanted });
      if (courseCode === wanted) rows = found.rows;
    } catch {
      if (courseCode === wanted) failed = true;
    }
  }

  const toAlign = $derived(sharedCoursesToAlign(members));

  const quickCourses = $derived.by(() => {
    const alignSet = new Set(toAlign.map((c) => c.courseCode));
    const codes = new Set<string>();
    for (const m of members) {
      if (!m.showClasses) continue;
      for (const b of m.blocks) {
        if (b.courseCode && !alignSet.has(b.courseCode))
          codes.add(b.courseCode);
      }
    }
    return [...codes].sort().slice(0, 6);
  });

  function pickQuick(value: string) {
    query = value;
    void pick(value);
  }

  function togglePreview(fit: OfferingGroupFit) {
    if (previewKey === fit.offering.key) {
      previewKey = null;
      onPreview([]);
    } else {
      previewKey = fit.offering.key;
      onPreview(fit.blocks);
    }
  }

  function sectionLine(s: ClassMapValue): string {
    const time = s.schedule?.length
      ? s.schedule.map(formatScheduleShort).join(", ")
      : "TBA";
    return [`${formatSectionType(s.type)} ${time}`, s.roomCode]
      .filter(Boolean)
      .join(", ");
  }

  async function copySection(fit: OfferingGroupFit) {
    const url = `${location.origin}/planner/friends/${code}`;
    const text = formatOfferingShareText(
      fit.offering,
      fit.fitCount,
      members.length,
      url,
    );
    try {
      await navigator.clipboard.writeText(text);
      toast.show("Section copied for your group chat.", "success");
    } catch {
      toast.show("Couldn't copy that.", "error");
    }
  }
</script>

<section
  class="border-t border-border px-3 py-3"
  aria-labelledby="group-plan-together"
>
  <h2
    id="group-plan-together"
    class="mb-2 text-[0.9375rem] font-semibold text-ink"
  >
    Find a class together
  </h2>
  <label class="search-box">
    <Search size={16} aria-hidden="true" />
    <input
      type="search"
      placeholder="Search course (e.g. STS 1, CMSC 21)"
      bind:value={query}
      oninput={() => search(query)}
      aria-label="Search course to plan together"
    />
  </label>

  {#if !courseCode && (toAlign.length > 0 || quickCourses.length > 0)}
    <div class="chips" aria-label="Courses in this group">
      {#each toAlign as item (item.courseCode)}
        <button
          type="button"
          class="chip chip--align"
          onclick={() => pickQuick(item.courseCode)}
        >
          {item.courseCode} ({item.members.length} to align)
        </button>
      {/each}
      {#each quickCourses as c (c)}
        <button type="button" class="chip" onclick={() => pickQuick(c)}
          >{c}</button
        >
      {/each}
    </div>
  {/if}

  {#if courseCode}
    {#if failed}
      <div
        class="mt-2 flex items-center justify-between gap-2 text-sm text-muted"
      >
        <span>Couldn't load sections.</span>
        <button type="button" class="underline" onclick={() => pick(query)}
          >Try again</button
        >
      </div>
    {:else if rows === null}
      <p class="mt-2 text-sm text-muted">Checking sections...</p>
    {:else if ranked.length === 0}
      <p class="mt-2 text-sm text-muted">
        No sections found for "{courseCode}".
      </p>
    {:else}
      <ul class="results" aria-label="Sections ranked by group fit">
        {#each shown as fit (fit.offering.key)}
          {@const key =
            offeringGroupKey(fit.offering.courseCode, fit.offering.section) ??
            ""}
          {@const added = addedKeys.has(key)}
          {@const swapping =
            !added && plannedCourses.has(fit.offering.courseCode)}
          {@const allFit =
            members.length > 0 && fit.fitCount === members.length}
          {@const active = previewKey === fit.offering.key}
          <li class="row" data-active={active}>
            <button
              type="button"
              class="row__main"
              onclick={() => togglePreview(fit)}
              aria-pressed={active}
            >
              <span class="row__top">
                <span class="row__title"
                  >{fit.offering.courseCode} {fit.offering.section}</span
                >
                <span class="row__fit" data-all={allFit}>
                  {#if fit.unscheduled}
                    TBA
                  {:else if allFit}
                    All {members.length} free
                  {:else}
                    {fit.fitCount} of {members.length} free
                  {/if}
                </span>
              </span>
              {#each fit.offering.sections as s (s.id)}
                <span class="row__sched">{sectionLine(s)}</span>
              {/each}
              {#if fit.inSectionMembers.length > 0}
                <span class="row__meta"
                  >With {fit.inSectionMembers.join(", ")}</span
                >
              {/if}
              {#if fit.switchableMembers.length > 0}
                <span class="row__meta">
                  {fit.switchableMembers
                    .map((s) => `${s.name} (${s.fromSection})`)
                    .join(", ")} can switch
                </span>
              {/if}
              {#if fit.conflicts.length > 0}
                <span class="row__conflict">
                  Conflicts with {fit.conflicts
                    .map((c) =>
                      c.courseCode ? `${c.name} (${c.courseCode})` : c.name,
                    )
                    .join(", ")}
                </span>
              {/if}
            </button>
            <div class="row__actions">
              <button
                type="button"
                class="action"
                data-added={added}
                onclick={() => onToggle(fit.offering)}
                aria-label={added
                  ? `Remove ${fit.offering.courseCode} ${fit.offering.section}`
                  : swapping
                    ? `Switch to ${fit.offering.courseCode} ${fit.offering.section}`
                    : `Add ${fit.offering.courseCode} ${fit.offering.section}`}
              >
                {#if added}
                  <Check size={14} aria-hidden="true" />
                  Added
                {:else if swapping}
                  Switch
                {:else}
                  <Plus size={14} aria-hidden="true" />
                  Add
                {/if}
              </button>
              <button
                type="button"
                class="icon-btn"
                onclick={() => copySection(fit)}
                aria-label="Copy {fit.offering.courseCode} {fit.offering
                  .section} for group chat"
              >
                <Copy size={14} aria-hidden="true" />
              </button>
            </div>
          </li>
        {/each}
      </ul>
      {#if ranked.length > 6 && !expanded}
        <button type="button" class="more" onclick={() => (expanded = true)}>
          Show all {ranked.length} sections
        </button>
      {/if}
    {/if}
  {/if}
</section>

<style>
  .search-box {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 1px solid var(--color-border-input);
    border-radius: 0.5rem;
    background: var(--color-elevated);
    color: var(--color-muted);
  }

  .search-box input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--color-ink);
    font-size: 0.9375rem;
    outline: none;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }

  .chip {
    min-height: 2rem;
    padding: 0 0.75rem;
    border: 1px solid var(--color-border-input);
    border-radius: 999px;
    background: var(--color-elevated);
    color: var(--color-ink);
    font-size: 0.8125rem;
    cursor: pointer;
  }

  .chip:hover {
    background: var(--color-border);
  }

  .chip--align {
    border-color: var(--theme-accent-fill, #7b1113);
    font-weight: 600;
  }

  .results {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 0.75rem 0 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 0.75rem;
    background: var(--color-elevated);
  }

  .row[data-active="true"] {
    border-color: var(--theme-accent-fill, #7b1113);
  }

  .row__main {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .row__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .row__title {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--color-ink);
  }

  .row__fit {
    padding: 0.125rem 0.5rem;
    border-radius: 999px;
    background: var(--color-border);
    color: var(--color-ink);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .row__fit[data-all="true"] {
    background: color-mix(in srgb, var(--color-ok) 22%, transparent);
    color: var(--color-ink);
  }

  .row__sched {
    font-size: 0.8125rem;
    color: var(--color-muted);
  }

  .row__meta {
    font-size: 0.8125rem;
    color: var(--color-ink);
  }

  .row__conflict {
    font-size: 0.8125rem;
    color: var(--color-bad);
  }

  .row__actions {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.25rem;
    flex-shrink: 0;
  }

  .action {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.25rem;
    padding: 0 0.75rem;
    border: 1px solid var(--theme-accent-fill, #7b1113);
    border-radius: 999px;
    background: var(--theme-accent-fill, #7b1113);
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .action[data-added="true"] {
    border-color: var(--color-border-input);
    background: transparent;
    color: var(--color-ink);
  }

  .icon-btn {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border: 1px solid var(--color-border);
    border-radius: 999px;
    background: transparent;
    color: var(--color-muted);
    cursor: pointer;
  }

  .icon-btn:hover {
    background: var(--color-border);
    color: var(--color-ink);
  }

  .more {
    margin-top: 0.5rem;
    min-height: 2.5rem;
    width: 100%;
    border: 1px solid var(--color-border-input);
    border-radius: 999px;
    background: transparent;
    color: var(--color-ink);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }
</style>
