<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { DORM_KINDS } from "@constants/building-types";
  import { clearMapFilter } from "@lib/map-filters";
  import {
    measureVisibleMapPadding,
    paddingForFit,
    pointsBounds,
    SIDE_PANEL_WIDTH_PX,
  } from "@lib/map-fit";
  import { mapStore, sidePanelStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Chip from "@ui/ui/Chip.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";

  /**
   * What a filter chip left on the map: a few places, and the way to the rest.
   * The full list is one tap further, so the map stays in use.
   */
  type Item = {
    id: number | string;
    label: string;
    meta: string | null;
    icon: string;
    lat?: number | null;
    lon?: number | null;
    open: () => void;
  };
  type Props = {
    title: string;
    noun: string;
    plural: string;
    items: Item[];
    /** Before narrowing down. */
    total: number;
    dorms?: boolean;
    /** Kinds of dorm there is at least one of. */
    dormKinds?: string[];
  };

  let {
    title,
    noun,
    plural,
    items,
    total,
    dorms = false,
    dormKinds = [],
  }: Props = $props();

  const phone = new MediaQuery("max-width: 47.99rem");

  const kind = $derived(
    DORM_KINDS.find((entry) => entry.id === sidePanelStore.dormKind),
  );
  const one = $derived(kind?.noun ?? noun);
  const many = $derived(kind ? `${kind.noun}s` : plural);
  const summary = $derived(`${items.length} ${items.length === 1 ? one : many}`);

  const points = $derived(
    items.flatMap((item): [number, number][] =>
      item.lat != null && item.lon != null ? [[item.lon, item.lat]] : [],
    ),
  );

  function padding(map: NonNullable<typeof mapStore.mapInstance>) {
    return measureVisibleMapPadding(map, {
      mobile: phone.current,
      leftPanelWidth: sidePanelStore.collapsed ? 0 : SIDE_PANEL_WIDTH_PX,
    });
  }

  // Counted once the map has come to rest: opening a filter moves it first.
  let outside = $state(0);
  $effect(() => {
    const map = mapStore.mapInstance;
    const all = points;
    if (!map) return;
    const count = () => {
      const pad = padding(map);
      const { clientWidth, clientHeight } = map.getContainer();
      // Half a pin may stick out and still be seen.
      const slack = 24;
      outside = all.filter((point) => {
        const { x, y } = map.project(point);
        return (
          x < pad.left - slack ||
          x > clientWidth - pad.right + slack ||
          y < pad.top - slack ||
          y > clientHeight - pad.bottom + slack
        );
      }).length;
    };
    map.on("moveend", count);
    return () => map.off("moveend", count);
  });
  const noneHere = $derived(points.length > 0 && outside === points.length);

  function showAll() {
    const map = mapStore.mapInstance;
    const bounds = pointsBounds(points);
    if (!map || !bounds) return;
    map.fitBounds(bounds, {
      padding: paddingForFit(map, padding(map)),
      maxZoom: 17.5,
      duration: 900,
    });
  }

  const seeList = () => (sidePanelStore.summary = false);
  const rows = $derived(
    dorms ? (phone.current ? [] : items) : items.slice(0, phone.current ? 2 : 5),
  );
</script>

<div class="results">
  {#if noneHere}
    <PanelHeader
      title={`No ${many} in this area`}
      detail={`There ${points.length === 1 ? "is 1" : `are ${points.length}`} on campus.`}
    />
    <div class="pair" data-sheet-peek-end>
      <Button onclick={showAll}>
        {#snippet icon()}<DesignIcon name="map-line" />{/snippet}
        Show all {points.length}
      </Button>
      <Button kind="secondary" onclick={clearMapFilter}>
        {#snippet icon()}<DesignIcon name="close" />{/snippet}
        Clear filter
      </Button>
    </div>
  {:else}
    <PanelHeader
      title={phone.current ? summary : title}
      detail={phone.current ? undefined : summary}
      onclose={clearMapFilter}
    />
    {#if dorms}
      <div class="kinds" role="group" aria-label="Narrow down">
        {#each DORM_KINDS.filter((k) => dormKinds.includes(k.id)) as entry (entry.id)}
          <Chip
            active={entry.id === kind?.id}
            onclick={() =>
              (sidePanelStore.dormKind =
                entry.id === kind?.id ? null : entry.id)}
          >
            {entry.label}
          </Chip>
        {/each}
      </div>
      {#if outside > 0}
        <p>{outside} {outside === 1 ? "is" : "are"} outside this view</p>
      {/if}
    {/if}
    {#if rows.length > 0}
      <!-- With nothing under it, a phone sheet can stop here. -->
      <ul data-sheet-peek-end={total <= rows.length || undefined}>
        {#each rows as item (item.id)}
          <Row title={item.label} detail={item.meta ?? undefined}>
            {#snippet icon()}<DesignIcon name={item.icon} size={22} />{/snippet}
            {#snippet trailing()}
              <Button
                kind="soft"
                size="small"
                aria-label={`View ${item.label}`}
                onclick={item.open}
              >
                View
              </Button>
            {/snippet}
          </Row>
        {/each}
      </ul>
    {/if}
    {#if dorms}
      <div class:pair={phone.current} class="grid" data-sheet-peek-end>
        <Button onclick={showAll}>
          {#snippet icon()}<DesignIcon name="map-line" />{/snippet}
          Show all {points.length}{phone.current ? "" : " on the map"}
        </Button>
        {#if phone.current}
          <Button kind="secondary" onclick={seeList}>
            {#snippet icon()}<DesignIcon name="list" />{/snippet}
            See list
          </Button>
        {/if}
      </div>
    {:else if total > rows.length}
      <div class="grid" data-sheet-peek-end>
        <Button kind="secondary" onclick={seeList}>
          {#snippet icon()}<DesignIcon name="list" />{/snippet}
          See all {total}
        </Button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .results {
    display: grid;
    gap: 0.75rem;
  }

  .grid,
  .pair {
    display: grid;
    gap: 0.5rem;
  }

  .pair {
    grid-template-columns: 1fr 1fr;
  }

  .kinds {
    display: flex;
    gap: 0.375rem;
    margin-inline: calc(var(--sheet-pad, 1rem) * -1);
    padding-inline: var(--sheet-pad, 1rem);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .kinds > :global(*) {
    flex: none;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  @media (min-width: 64rem) {
    .results {
      gap: 0.875rem;
    }
  }
</style>
