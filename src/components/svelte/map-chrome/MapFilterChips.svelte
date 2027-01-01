<script lang="ts">
  import {
    pageScrollTarget,
    scrollEdges,
    wheelToHorizontal,
  } from "@lib/h-scroll";
  import { getAppData } from "@lib/context";
  import { directoryCounts } from "@lib/directory-counts";
  import { dormMatchesKind } from "@constants/building-types";
  import {
    activeMapFilter,
    clearMapFilter,
    MAP_FILTERS,
    openMapFilter,
  } from "@lib/map-filters";
  import { mapOverlays } from "@lib/stores/map-overlays.svelte";
  import { mapToolsStore, sidePanelStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";

  const appData = getAppData();

  const active = $derived(activeMapFilter());
  /** "Dorms, 5 of 14" once narrowed down, so the pins never look lost. */
  const activeCount = $derived.by(() => {
    if (!active) return "";
    const data = appData();
    const counts: Record<string, number | undefined> = directoryCounts(data);
    const total = counts[active.id];
    if (!total) return "";
    if (active.id !== "dorms" || !sidePanelStore.dormKind) return `, ${total}`;
    const shown = data.dorms?.filter((dorm) =>
      dormMatchesKind(dorm, sidePanelStore.dormKind),
    ).length;
    return `, ${shown} of ${total}`;
  });

  // Whatever is still drawn without its panel: layers, a kept route, a tool.
  const overlays = $derived(mapOverlays.stranded);
  const layersOnly = $derived(overlays.every((o) => o.kind === "layer"));
  const overlayIcons: Record<string, string> = {
    "jeep-routes": "jeepney",
    "transit-route": "jeepney",
    "my-classes": "class",
    "travel-time": "walk",
    measure: "ruler",
  };
  const overlayChips = $derived(
    overlays.length > 1 && layersOnly
      ? [
          {
            id: "layers",
            label: `${overlays.length} layers on`,
            icon: "layers",
            onclick: () => mapToolsStore.show("layers"),
          },
        ]
      : overlays.map((overlay) => ({
          id: overlay.id,
          label: overlay.label(),
          icon: overlayIcons[overlay.id] ?? "route",
          onclick: () => overlay.reopen?.(),
        })),
  );

  /** What is on, each with its way back, and one way to clear it. */
  const onChips = $derived(
    active && active.id !== "explore"
      ? [
          {
            id: active.id,
            label: `${active.label}${activeCount}`,
            icon: active.icon,
            onclick: () => sidePanelStore.expand(),
          },
        ]
      : active
        ? []
        : overlayChips,
  );

  function clear() {
    if (active) {
      clearMapFilter();
      return;
    }
    for (const overlay of overlays) overlay.clear();
  }

  let scroller = $state<HTMLDivElement | null>(null);
  let canScrollMore = $state(false);
  let canScrollBack = $state(false);

  /** Visible width of the chip cut off at the left edge (0 if none). */
  let leftCutPx = $state(0);

  function syncScrollMore() {
    const el = scroller;
    if (!el) {
      canScrollMore = false;
      canScrollBack = false;
      return;
    }
    const edges = scrollEdges(el);
    canScrollMore = edges.more;
    canScrollBack = edges.back;
    // Fade out exactly the chip cut off on the left, so no sliver of it
    // shows (at the end of a short row it can stick out past a fixed fade).
    const cut = ([...el.children] as HTMLElement[]).find(
      (c) =>
        c.offsetLeft < el.scrollLeft &&
        c.offsetLeft + c.offsetWidth > el.scrollLeft,
    );
    leftCutPx = cut ? cut.offsetLeft + cut.offsetWidth - el.scrollLeft : 0;
  }

  $effect(() => {
    const el = scroller;
    if (!el) return;
    void onChips.length;
    syncScrollMore();
    const ro = new ResizeObserver(syncScrollMore);
    ro.observe(el);
    el.addEventListener("scroll", syncScrollMore, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", syncScrollMore);
    };
  });

  /** Width of the faded edge (matches --fade-start / --fade-end). */
  const EDGE_PX = 24;

  /**
   * Page by whole chips: forward brings the first chip cut off on the right
   * to just inside the left fade; back brings the chip cut off on the left
   * to just inside the right fade. A fixed pixel step used to stop mid-chip,
   * leaving a sliver ("s" of "Dorms") beside the arrow.
   */
  function scrollChips(direction: 1 | -1 = 1) {
    const el = scroller;
    if (!el) return;
    const target = pageScrollTarget(
      el,
      [...el.children] as HTMLElement[],
      direction,
      EDGE_PX,
    );
    el.scrollTo({ left: target, behavior: "smooth" });
  }

  /** Trackpads / mice scroll vertically by default; convert to pan-x here. */
  function onWheel(event: WheelEvent) {
    const el = scroller;
    if (el && wheelToHorizontal(el, event)) syncScrollMore();
  }
</script>

<div class="map-filter-chips" role="toolbar" aria-label="Map pin filters">
  {#if canScrollBack}
    <button
      type="button"
      class="map-filter-chips__more"
      aria-label="Show previous filters"
      onclick={() => scrollChips(-1)}
    >
      <ChevronLeft size={14} aria-hidden="true" />
    </button>
  {/if}
  <!-- Edges fade where more chips are hidden, instead of cutting a chip off
       square (it read as a stray white box on phones). -->
  <div
    bind:this={scroller}
    class="map-filter-chips__scroll"
    class:map-filter-chips__scroll--fade-start={canScrollBack}
    class:map-filter-chips__scroll--fade-end={canScrollMore}
    style:--fade-clear={canScrollBack ? `${Math.max(14, leftCutPx)}px` : null}
    onwheel={onWheel}
  >
    {#if onChips.length > 0}
      {#each onChips as chip (chip.id)}
        <button
          type="button"
          class="map-filter-chips__chip map-filter-chips__chip--active"
          onclick={chip.onclick}
        >
          <DesignIcon name={chip.icon} size={18} />
          {chip.label}
        </button>
      {/each}
      <button type="button" class="map-filter-chips__chip" onclick={clear}>
        <span class="map-filter-chips__icon">
          <DesignIcon name="close" size={18} />
        </span>
        {!active && overlays.length > 1 ? "Clear all" : "Clear"}
      </button>
    {:else}
      {#each MAP_FILTERS as chip (chip.id)}
        <button
          type="button"
          class="map-filter-chips__chip"
          class:map-filter-chips__chip--active={active?.id === chip.id}
          aria-pressed={active?.id === chip.id}
          onclick={() => openMapFilter(chip.id)}
        >
          <span class="map-filter-chips__icon">
            <DesignIcon name={chip.icon} size={18} />
          </span>
          {chip.label}
        </button>
      {/each}
      <button
        type="button"
        class="map-filter-chips__chip"
        class:map-filter-chips__chip--active={mapToolsStore.open &&
          mapToolsStore.page === "more"}
        data-more-filters
        aria-haspopup="dialog"
        aria-expanded={mapToolsStore.open && mapToolsStore.page === "more"}
        onclick={() => mapToolsStore.toggle("more")}
      >
        <span class="map-filter-chips__icon">
          <DesignIcon name="more" size={18} />
        </span>
        More
      </button>
    {/if}
  </div>

  {#if canScrollMore}
    <button
      type="button"
      class="map-filter-chips__more"
      aria-label="Show more filters"
      onclick={() => scrollChips(1)}
    >
      <ChevronRight size={14} aria-hidden="true" />
    </button>
  {/if}
</div>

<style>
  .map-filter-chips {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    max-width: 100%;
  }

  .map-filter-chips__scroll {
    /* Chips measure offsetLeft against the scroller (see scrollChips). */
    position: relative;
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    touch-action: pan-x;
    scrollbar-width: none;
    /* Swipes settle on a chip edge, clear of the faded margin. */
    scroll-snap-type: x proximity;
    scroll-padding-inline: 1.5rem;
    /* overflow-x clips the other axis too: pad (and pull back) so the chip
       shadows are not shaved off at the top, bottom and ends. */
    padding: 0.75rem;
    margin: -0.75rem;
  }

  /* Tablets run the row to the screen's edge; nothing to pull back there. */
  @media (min-width: 48rem) and (max-width: 63.99rem) {
    .map-filter-chips__scroll {
      margin-right: 0;
    }
  }

  .map-filter-chips__chip {
    scroll-snap-align: start;
  }

  .map-filter-chips__scroll::-webkit-scrollbar {
    display: none;
  }

  .map-filter-chips__scroll--fade-start,
  .map-filter-chips__scroll--fade-end {
    --fade-start: 0px;
    --fade-end: 0px;
    /* Fully clear for most of the edge, then a short ramp: a chip scrolled
       half past the arrow disappears instead of showing a sliver. */
    mask-image: linear-gradient(
      to right,
      transparent 0,
      transparent var(--fade-clear, calc(var(--fade-start) * 0.6)),
      #000 calc(var(--fade-clear, calc(var(--fade-start) * 0.6)) + 0.625rem),
      #000 calc(100% - var(--fade-end)),
      transparent calc(100% - var(--fade-end) * 0.6),
      transparent 100%
    );
  }

  .map-filter-chips__scroll--fade-start {
    --fade-start: 1.5rem;
  }

  .map-filter-chips__scroll--fade-end {
    --fade-end: 1.5rem;
  }

  .map-filter-chips__chip,
  .map-filter-chips__more {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    height: 2.75rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--shadow-control);
    cursor: pointer;
  }

  .map-filter-chips__chip {
    padding: 0 0.875rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
  }

  .map-filter-chips__more {
    width: 2.75rem;
  }

  .map-filter-chips__chip:hover,
  .map-filter-chips__more:hover {
    background: var(--theme-soft);
  }

  .map-filter-chips__chip--active,
  .map-filter-chips__chip--active:hover {
    background: var(--theme-accent-fill);
    color: #fff;
  }

  .map-filter-chips__chip:focus-visible,
  .map-filter-chips__more:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .map-filter-chips__icon {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.125rem;
    height: 1.125rem;
    color: var(--theme-accent-text);
  }

  /* A mouse needs the arrows; touch swipes the row off the edge. */
  @media (hover: none) {
    .map-filter-chips__more {
      display: none;
    }

    .map-filter-chips__scroll {
      mask-image: none;
    }
  }

  .map-filter-chips__chip--active .map-filter-chips__icon {
    color: inherit;
  }

</style>
