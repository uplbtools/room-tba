<script lang="ts">
  import { getAppData } from "@lib/context";
  import { directoryCounts } from "@lib/directory-counts";
  import { MAP_FILTERS, MORE_FILTERS, openMapFilter } from "@lib/map-filters";
  import { editorChromeStore, mapToolsStore, modalStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";

  /** Phones list every category, since the row scrolls out of sight there. */
  let { all }: { all: boolean } = $props();

  const appData = getAppData();
  const counts: Record<string, number | undefined> = $derived(
    directoryCounts(appData()),
  );
  const PHONE_ORDER = [
    "buildings",
    "dorms",
    "food",
    "landmarks",
    "offices",
    "services",
    "jeepney",
    "events",
    "organizations",
    "colleges",
    "divisions",
    "classes",
  ];
  const filters = $derived(
    all
      ? PHONE_ORDER.flatMap((id) =>
          [...MAP_FILTERS, ...MORE_FILTERS].filter((f) => f.id === id),
        )
      : MORE_FILTERS,
  );
</script>

<ul class:grid={all}>
  {#each filters as filter (filter.id)}
    <li>
      <button type="button" onclick={() => openMapFilter(filter.id)}>
        <span class="icon"><DesignIcon name={filter.icon} /></span>
        <span class="label">{filter.label}</span>
        {#if counts[filter.id]}
          <span class="count">{counts[filter.id]}</span>
        {/if}
      </button>
    </li>
  {/each}
</ul>
<Button
  kind="secondary"
  onclick={() => {
    mapToolsStore.close();
    editorChromeStore.openAdditionModal();
  }}
>
  {#snippet icon()}<DesignIcon name="edit" />{/snippet}
  Help improve the map
</Button>
<Button
  kind="secondary"
  onclick={() => {
    mapToolsStore.close();
    modalStore.openModal("hotlines");
  }}
>
  {#snippet icon()}<DesignIcon name="info" />{/snippet}
  Emergency hotlines
</Button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    box-sizing: border-box;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.75rem 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }

  button:hover {
    background: var(--theme-soft);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  ul:not(.grid) > li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  .icon {
    display: inline-flex;
    color: var(--theme-accent-text);
  }

  .label {
    flex: 1;
    min-width: 0;
  }

  .count {
    color: var(--theme-text-muted);
    font-weight: 400;
  }

  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  .grid button {
    gap: 0.5rem;
    padding: 0.75rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
  }
</style>
