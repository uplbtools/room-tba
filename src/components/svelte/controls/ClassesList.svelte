<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { CLASS_BROWSE_SCOPE_NOTE } from "@lib/amis/room-scheduled-types";
  import { fetchClassPage } from "@lib/classes-api";
  import { clearMapFilter } from "@lib/map-filters";
  import { termStore } from "@lib/store.svelte";
  import type { ClassMapValue } from "@lib/types";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import ClassRows from "@ui/room/ClassRows.svelte";
  import ScheduleFreshnessNote from "@ui/ScheduleFreshnessNote.svelte";
  import TermSelector from "@ui/TermSelector.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";

  const PAGE_SIZE = 25;

  let classes = $state.raw<ClassMapValue[]>([]);
  let nextCursor = $state<string | null>(null);
  let loading = $state(true);
  let failed = $state(false);
  let search = $state("");
  const prefix = $derived(search.trim());

  onMount(() => termStore.init());

  let request = 0;
  async function load(cursor: string | null) {
    const mine = ++request;
    loading = true;
    failed = false;
    try {
      const page = await fetchClassPage({
        termId: termStore.activeTermId,
        courseCodePrefix: prefix || undefined,
        limit: PAGE_SIZE,
        cursor,
      });
      // A newer search has taken over.
      if (mine !== request) return;
      classes = cursor ? [...classes, ...page.rows] : page.rows;
      nextCursor = page.hasMore ? page.nextCursor : null;
    } catch {
      if (mine === request) failed = true;
    } finally {
      if (mine === request) loading = false;
    }
  }

  $effect(() => {
    void [termStore.activeTermId, prefix];
    untrack(() => {
      classes = [];
      nextCursor = null;
      void load(null);
    });
  });
</script>

<div class="list">
  <PanelHeader
    title="Classes"
    detail="Every class this semester"
    onclose={clearMapFilter}
  />
  <!-- First: it decides what the search looks through. -->
  <TermSelector />
  <label>
    <DesignIcon name="search" />
    <input
      type="search"
      placeholder="Find a course, like CMSC"
      aria-label="Find a course by its code"
      autocomplete="off"
      bind:value={search}
    />
  </label>
  {#if classes.length > 0}
    <ClassRows {classes} />
  {:else if loading}
    <EntitySkeleton variant="classes" label="Loading classes…" />
  {:else if !failed}
    <p role="status">
      {prefix
        ? `No course code starts with “${prefix}” in ${termStore.activeTerm?.label ?? "this semester"}. Try a shorter code or another semester.`
        : "No classes are listed for this semester yet. Try another one."}
    </p>
  {/if}
  {#if failed}
    <Notice
      icon="offline"
      title="Couldn’t load classes"
      detail="Check your connection, then try again."
    />
  {/if}
  {#if failed || nextCursor}
    <Button
      kind="secondary"
      disabled={loading}
      onclick={() => void load(classes.length > 0 ? nextCursor : null)}
    >
      {#snippet icon()}
        <DesignIcon name={failed ? "retry" : "list"} />
      {/snippet}
      {failed ? "Try again" : loading ? "Loading…" : "See more classes"}
    </Button>
  {/if}
  <p>{CLASS_BROWSE_SCOPE_NOTE}</p>
  <ScheduleFreshnessNote
    importedAt={termStore.activeTerm?.classesImportedAt}
    termId={termStore.activeTermId}
  />
</div>

<style>
  .list {
    display: grid;
    gap: 0.75rem;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    box-sizing: border-box;
    height: 3rem;
    padding: 0 1rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-full);
    color: var(--theme-accent-text);
  }

  label:focus-within {
    outline: 2px solid var(--theme-focus);
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--theme-text);
    font-size: 1rem;
  }

  input::placeholder {
    color: var(--theme-text-muted);
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }
</style>
