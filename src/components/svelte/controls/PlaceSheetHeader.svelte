<script lang="ts">
  import type { Snippet } from "svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { openCampusBrowse, type CampusBrowseTab } from "@lib/browse-campus";
  import { CAMPUS_BROWSE_LABELS } from "@lib/browse-campus-shared";
  import { queryStore, sidePanelStore } from "@lib/store.svelte";

  /**
   * The header every place sheet shares (building, dorm, place, room): name
   * with Back and the one close X, one plain line that says what it is, then
   * Directions and Save side by side and a sideways row of smaller actions.
   * Sticky; once the body scrolls only the name line stays.
   */
  type Props = {
    title: string;
    /** Inline after the name (a dorm's short name). */
    titleSuffix?: Snippet;
    /** Category as plain text, never a pill: it is not tappable. */
    label?: string | null;
    /** One line of facts, "42 rooms, 3 classes now". */
    facts?: string | null;
    /** Longer name or context under the title (a room's full name). */
    context?: string | null;
    closeLabel: string;
    /** The page this one belongs to (a room's building), named over the title. */
    back?: { label: string; onclick: () => void } | null;
    /** Directions, Save, then the scrolling pills (EntityActionScroll). */
    children?: Snippet;
  };

  let {
    title,
    titleSuffix,
    label = null,
    facts = null,
    context = null,
    closeLabel,
    back = null,
    children,
  }: Props = $props();

  // Only when it was opened from Explore or one of its lists; from search, a
  // pin or a link there is nothing to go back to.
  const goBack = $derived.by(() => {
    if (back) return back;
    const origin = queryStore.browseOrigin as CampusBrowseTab | null;
    return (
      origin && {
        label: CAMPUS_BROWSE_LABELS[origin],
        onclick: () => openCampusBrowse(queryStore, sidePanelStore, origin),
      }
    );
  });

  // On phones Back sits on the map above the sheet (Entry.svelte).
  $effect(() => {
    sidePanelStore.back = goBack;
    return () => {
      sidePanelStore.back = null;
    };
  });

  function close() {
    queryStore.clearQuery();
    queryStore.inputValue = "";
    // openPanel() metadata outranks the query in resolvePanelContent.
    sidePanelStore.closePanel();
  }

  // Once the body has scrolled, the header shrinks to the name line: the
  // pinned part should not eat a third of a full sheet.
  let headerEl = $state<HTMLElement | null>(null);
  let stuck = $state(false);
  $effect(() => {
    const scroller = headerEl?.closest<HTMLElement>(
      ".bottom-sheet__body, .side-panel-details",
    );
    if (!scroller) return;
    const sync = () => {
      // Hysteresis: shrinking moves content up, which must not unstick it.
      stuck = scroller.scrollTop > (stuck ? 2 : 12);
    };
    sync();
    scroller.addEventListener("scroll", sync, { passive: true });
    return () => scroller.removeEventListener("scroll", sync);
  });
</script>

<header
  class="place-sheet-header"
  class:place-sheet-header--stuck={stuck}
  bind:this={headerEl}
>
  <div class="title-row">
    {#if goBack && !back}
      <button
        type="button"
        class="icon-button back"
        aria-label={`Back to ${goBack.label}`}
        onclick={goBack.onclick}
      >
        <DesignIcon name="back" size={24} />
      </button>
    {/if}
    <div class="title">
      {#if back}
        <button type="button" class="parent" onclick={back.onclick}>
          <DesignIcon name="back" size={16} />
          <span class="sr-only">Back to</span>
          {back.label}
        </button>
      {/if}
      <h2 class:big={back}>
        {title}
        {@render titleSuffix?.()}
      </h2>
      {#if context}<p>{context}</p>{/if}
      {#if label || facts}
        <p>{[label, facts].filter(Boolean).join(", ")}</p>
      {/if}
    </div>
    <button
      type="button"
      class="icon-button"
      aria-label={closeLabel}
      onclick={close}
    >
      <DesignIcon name="close" size={24} />
    </button>
  </div>
  <div class="place-sheet-header__actions">
    {@render children?.()}
  </div>
</header>

<style>
  .place-sheet-header {
    position: sticky;
    top: 0;
    z-index: 4;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    flex-shrink: 0;
    /* Runs to the sheet's edges, so rows do not show beside it. */
    margin-inline: calc(-1 * var(--sheet-pad, 1rem));
    padding-inline: var(--sheet-pad, 1rem);
    background: var(--theme-surface);
  }

  .place-sheet-header--stuck {
    padding-bottom: 0.75rem;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  /* 18px of the sheet, 44px to tap. */
  .parent {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.125rem;
    color: var(--theme-accent-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }

  .parent::after {
    content: "";
    position: absolute;
    inset: -0.8125rem -0.25rem;
  }

  .parent:hover {
    text-decoration: underline;
  }

  .parent:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: 2px;
  }

  p {
    margin-top: 0.125rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  /* 24px icon; the margin gives back the rest of its 44px tap area. */
  .icon-button {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.625rem;
    border-radius: var(--radius-full);
    color: var(--theme-text);
    cursor: pointer;
  }

  :global(.mobile) .back {
    display: none;
  }

  .icon-button:hover {
    background: var(--theme-soft);
  }

  .icon-button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  /* Directions and Save share the first row; the rest scroll below them. */
  .place-sheet-header__actions {
    display: flex;
    flex-wrap: wrap;
    gap: inherit;
    column-gap: 0.5rem;
    min-width: 0;
  }

  .place-sheet-header--stuck .place-sheet-header__actions {
    display: none;
  }

  .place-sheet-header__actions > :global(.entity-action-scroll) {
    flex: 1 0 100%;
    width: 100%;
  }

  /* The action components are shared with older panels, so their look here is
     set from outside; :root outranks the desktop chip rule in Entry.svelte. */
  :global(:root) .place-sheet-header__actions > :global(.map-chrome-action-chip) {
    flex: 1 1 0;
    justify-content: center;
    box-sizing: border-box;
    height: 3rem;
    padding: 0 1rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
    background: var(--theme-surface);
    box-shadow: none;
    color: var(--theme-text);
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  :global(:root)
    .place-sheet-header__actions
    > :global(.map-chrome-action-chip--primary) {
    border-color: transparent;
    background: var(--theme-accent-fill);
    color: #fff;
  }

  :global(:root)
    .place-sheet-header__actions
    > :global(.map-chrome-action-chip:hover) {
    background: var(--theme-soft);
  }

  :global(:root)
    .place-sheet-header__actions
    > :global(.map-chrome-action-chip--primary:hover) {
    background: var(--theme-action-hover);
  }

  .place-sheet-header__actions
    > :global(.map-chrome-action-chip .map-chrome-action-chip__inner) {
    gap: 0.5rem;
  }

  .place-sheet-header__actions > :global(.map-chrome-action-chip svg) {
    width: 1.25rem;
    height: 1.25rem;
  }

  :global(:root)
    .place-sheet-header__actions
    :global(.entity-actions__scroll > :is(button, a)) {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.375rem;
    box-sizing: border-box;
    width: auto;
    max-width: none;
    height: 2.75rem;
    min-height: 0;
    padding: 0 0.875rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: none;
    color: var(--theme-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-decoration: none;
    white-space: nowrap;
  }

  :global(:root)
    .place-sheet-header__actions
    :global(.entity-actions__scroll > :is(button, a):hover) {
    background: var(--theme-soft);
  }

  .place-sheet-header__actions
    :global(.entity-actions__scroll .map-chrome-action-chip__inner) {
    gap: 0.375rem;
  }

  .place-sheet-header__actions :global(.entity-actions__scroll svg) {
    width: 1.125rem;
    height: 1.125rem;
    color: var(--theme-accent-text);
  }

  .place-sheet-header__actions :global(:is(button, a):focus-visible) {
    outline: 3px solid var(--theme-focus);
    outline-offset: -1px;
  }

  @media (min-width: 64rem) {
    .big {
      font-size: 1.625rem;
      line-height: 1.2;
    }

    .place-sheet-header {
      gap: 0.875rem;
    }

    .place-sheet-header--stuck {
      padding-bottom: 0.875rem;
    }
  }
</style>
