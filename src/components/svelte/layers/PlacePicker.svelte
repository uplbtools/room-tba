<script lang="ts">
  import { getAppData } from "@lib/context";
  import type { BuildingData, DormData } from "@lib/types";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** Find a building or dorm by name, to start from or to measure to. */
  type Props = {
    onpick: (place: {
      lat: number;
      lng: number;
      label: string;
      category: "building" | "dorm";
      row: BuildingData | DormData;
    }) => void;
    /** List every place before anything is typed. */
    all?: boolean;
  };

  let { onpick, all = false }: Props = $props();

  const appData = getAppData();
  let query = $state("");

  const places = $derived.by(() => {
    const { buildings, dorms } = appData();
    return [
      ...(buildings ?? []).map((row) => ({
        name: row.buildingName,
        icon: "building" as const,
        row,
      })),
      ...(dorms ?? []).map((row) => ({ name: row.dormName, icon: "dorm" as const, row })),
    ]
      .filter(({ row }) => row.lat !== null && row.lon !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  const shown = $derived.by(() => {
    const words = query.trim().toLowerCase();
    if (!words) return all ? places : [];
    return places
      .filter((place) => place.name.toLowerCase().includes(words))
      .slice(0, 6);
  });
</script>

<label>
  <DesignIcon name="search" />
  <input
    type="search"
    placeholder="Search a building or dorm"
    aria-label="Search a building or dorm"
    bind:value={query}
  />
</label>
{#if shown.length > 0}
  <ul>
    {#each shown as place (`${place.icon}:${place.row.id}`)}
      <Row
        title={place.name}
        onclick={() =>
          onpick({
            lat: place.row.lat,
            lng: place.row.lon,
            label: place.name,
            category: place.icon,
            row: place.row,
          })}
      >
        {#snippet icon()}<DesignIcon name={place.icon} size={22} />{/snippet}
      </Row>
    {/each}
  </ul>
{:else if query.trim()}
  <p role="status">No building or dorm by that name.</p>
{/if}

<style>
  label {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.5rem;
    height: 2.875rem;
    padding-inline: 0.875rem;
    border-radius: var(--radius-full);
    background: var(--theme-soft);
    color: var(--theme-accent-text);
  }

  label:focus-within {
    outline: 3px solid var(--theme-focus);
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    background: none;
    color: var(--theme-text);
    outline: none;
  }

  input::placeholder {
    color: var(--theme-text-muted);
    opacity: 1;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }
</style>
