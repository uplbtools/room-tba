<script lang="ts">
  import { droppedPinStore } from "@lib/dropped-pin.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { onMount } from "svelte";
  import { debounce } from "es-toolkit";
  import { fade } from "svelte/transition";
  import ShieldCheck from "@lucide/svelte/icons/shield-check";
  import { getAppData } from "@lib/context";
  import { getMapChromeVisibility } from "@lib/map-chrome";
  import {
    adminAuthStore,
    directionsStore,
    editorChromeStore,
    jeepneyStore,
    locationStore,
    mapEditStore,
    mapToolsStore,
    modalStore,
    proposalsStore,
    queryStore,
    sidePanelStore,
    YOUR_LOCATION_LABEL,
  } from "@lib/store.svelte";
  import Suggestions from "./Suggestions.svelte";
  import DirectionsRouteChips from "@ui/directions/DirectionsRouteChips.svelte";
  import NavigationBanner from "@ui/directions/NavigationBanner.svelte";
  import LocationNotice from "@ui/LocationNotice.svelte";
  import MapFilterChips from "@ui/map-chrome/MapFilterChips.svelte";
  import { observeBlockHeight } from "@lib/layout-css-vars";
  import { registerSearchFocus } from "@lib/search-focus";
  import { registerEphemeralOverlayDismisser } from "@lib/overlay-stack";
  import { readAppState, withAppState } from "@lib/app-url-state";
  import { replaceAppUrl } from "@lib/overlay-history";
  import { trackOverlay } from "@lib/track-overlay.svelte";
  import { dropdownFadeIn, dropdownFadeOut } from "@lib/motion";
  import { LANDSCAPE_COMPACT_MEDIA } from "@lib/bottom-sheet-snap";
  import { MediaQuery } from "svelte/reactivity";

  import ArrowLeft from "@lucide/svelte/icons/arrow-left";

  let searchElement = $state<HTMLInputElement | null>(null);
  let shellMainEl = $state<HTMLDivElement | null>(null);
  let chromeEl = $state<HTMLDivElement | null>(null);
  let draftInput = $state("");
  let suggestionsRef = $state<ReturnType<typeof Suggestions> | null>(null);
  let searchFocused = $state(false);
  const mobile = new MediaQuery("max-width: 47.99rem");
  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");

  const appData = getAppData();
  const { loaded } = $derived(appData());
  const chrome = $derived(getMapChromeVisibility());

  $effect(() => {
    const el = mobile.current ? shellMainEl : chromeEl;
    if (!el) return;
    return observeBlockHeight(el, "--search-block-height");
  });

  onMount(() => {
    const unregisterFocus = registerSearchFocus(() => {
      const apply = () => {
        searchFocused = true;
        searchElement?.focus();
        searchElement?.select();
      };
      apply();
      // Re-assert after modal focus-trap teardown restores focus to the trigger.
      requestAnimationFrame(() => requestAnimationFrame(apply));
    });
    const unregisterDismiss = registerEphemeralOverlayDismisser(() => {
      searchFocused = false;
      searchElement?.blur();
    });
    // /?q=… opens with that search running. Strip it from the entry under
    // the search layer; the effect below writes it back where it belongs.
    const initialQ = readAppState(location.search).q;
    if (initialQ && queryStore.category === null) {
      replaceAppUrl((url) => withAppState(url, { q: null }));
      draftInput = initialQ;
      queryStore.inputValue = initialQ;
      queryStore.setType("query");
      searchElement?.focus();
    }
    return () => {
      unregisterFocus();
      unregisterDismiss();
    };
  });

  const commitSearchInput = debounce((searchInput: string) => {
    queryStore.inputValue = searchInput;
    queryStore.setType("query");
  }, 200);

  $effect(() => {
    if (queryStore.type === "result" || queryStore.category !== null) {
      draftInput = queryStore.inputValue;
      return;
    }
    if (queryStore.inputValue === "") {
      draftInput = "";
    }
  });

  function handleInput(
    event: Event & { currentTarget: EventTarget & HTMLInputElement },
  ) {
    if (queryStore.type === "result" || queryStore.category !== null) {
      queryStore.exitResultMode();
    }
    draftInput = event.currentTarget.value;
    commitSearchInput(draftInput);
  }

  function closeSearchContext() {
    commitSearchInput.cancel();
    queryStore.clearQuery();
    draftInput = "";
    searchElement?.focus();
    // `openPanel()` metadata outranks the query in resolvePanelContent, so
    // clearing the query alone would leave a stale panel on screen.
    sidePanelStore.closePanel();
  }

  function dismissMobileSearch() {
    searchFocused = false;
    searchElement?.blur();
  }

  /** Enter opens the top result, or lists every match when it's ambiguous. */
  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.isComposing) return;
    if (draftInput.trim() === "") return;
    event.preventDefault();
    // Commit the debounced text now so Enter acts on what is in the box.
    commitSearchInput.flush();
    suggestionsRef?.handleEnter();
  }

  // Once a start or end point is chosen, hand the screen back to the map so
  // the new route is visible. Plain `let` so the effect does not track it.
  let wasPicking = false;
  $effect(() => {
    const picking = directionsStore.picking !== null;
    if (wasPicking && !picking) dismissMobileSearch();
    wasPicking = picking;
  });

  const mobileSearchActive = $derived(mobile.current && searchFocused);

  // The phone search is a full-screen layer and the desktop one a dropdown:
  // either way Back closes it. Transient, so a place picked from it replaces
  // its entry rather than stacking on it.
  trackOverlay(
    "search",
    () => (mobile.current ? mobileSearchActive : showSearchDropdown),
    dismissMobileSearch,
    () => ({ transient: true }),
  );

  // Typed search text rides in ?q= (on the search layer's own entry on
  // phones), so the URL can be shared or reloaded mid-search.
  $effect(() => {
    const q =
      queryStore.type === "query" && queryStore.category === null
        ? draftInput.trim()
        : "";
    if (mobile.current && !mobileSearchActive && q !== "") return;
    replaceAppUrl((url) => withAppState(url, { q }));
  });

  // That X, or on a list its own, is the one close control.
  const sheetOwnsClose = $derived(
    queryStore.ownsSheetHeader && !directionsStore.active,
  );
  const jeepList = $derived(
    queryStore.category === "browse" &&
      queryStore.queryValue === "jeepney" &&
      jeepneyStore.selectedRouteId === null,
  );
  /** A map tool has the map to itself. */
  const mapTool = $derived(
    mapToolsStore.open &&
      ["tools", "walking", "measure"].includes(mapToolsStore.page),
  );
  /** A filter's results card leaves the search and its chip in place. */
  const filterOn = $derived(
    queryStore.category === "events" ||
      queryStore.category === "classes" ||
      (queryStore.category === "browse" &&
        (sidePanelStore.summary || jeepList)),
  );
  const web = new MediaQuery("min-width: 64rem");
  const landscape = new MediaQuery(LANDSCAPE_COMPACT_MEDIA);
  /** Phones give the map the strip above an open sheet. */
  const hiddenBySheet = $derived(
    mobile.current &&
      !landscape.current &&
      (sheetOwnsClose || droppedPinStore.at !== null) &&
      !filterOn &&
      !searchFocused,
  );

  const clearSelectionLabel = $derived(
    queryStore.type === "result" && queryStore.category !== null
      ? "Close details"
      : "Clear search",
  );

  function openEditorTools() {
    searchFocused = false;
    searchElement?.blur();
    modalStore.openModal("editor-tools");
  }

  const showEditorChrome = $derived(
    chrome.showEditorShelf &&
      (adminAuthStore.canPublish || adminAuthStore.canReview),
  );

  const editorChipLabel = $derived(mapEditStore.enabled ? "Editing" : "Editor");
  const editorOpenLabel = $derived(
    proposalsStore.pendingCount > 0
      ? `Open editor tools, ${proposalsStore.pendingCount} pending`
      : "Open editor tools",
  );

  const directionsSearchActive = $derived(
    directionsStore.active && !directionsStore.navigating,
  );

  let directionsDraft = $state("");
  const showSearchDropdown = $derived(
    chrome.showSearchSuggestions &&
      searchFocused &&
      // Beside the From / To card, the choices below answer an empty field.
      !(directionsSearchActive && !mobile.current && directionsDraft.trim() === ""),
  );


  /** Typing in the From / To fields drives the same place search. */
  function handleDirectionsSearchInput(value: string) {
    directionsDraft = value;
    if (queryStore.type === "result" || queryStore.category !== null) {
      queryStore.exitResultMode();
    }
    commitSearchInput(value);
  }

  $effect(() => {
    if (queryStore.category !== null && queryStore.type === "result") {
      // Keep the search open while adding multiple directions stops.
      if (directionsSearchActive) return;
      searchElement?.blur();
    }
  });
</script>

<div
  class="search-root"
  class:mobile-shell={mobile.current}
  class:search-input-focused={searchFocused}
  class:search-mobile-active={mobileSearchActive}
  class:hidden-by-sheet={hiddenBySheet}
  class:search-suggestions-open={showSearchDropdown}
  class:search-query-active={draftInput.trim() !== ""}
>
  <div class="search-shell-main" bind:this={shellMainEl}>
    {#if directionsStore.navigating}
      <!-- Navigating: the instruction banner is the only top chrome. -->
      <NavigationBanner />
    {:else}
    <div
      bind:this={chromeEl}
      class="map-search-chrome"
      class:map-search-chrome--redesign={!mobile.current}
      class:map-search-chrome--mobile-redesign={mobile.current}
    >
      <div class="map-search-chrome__bar">
        {#if directionsSearchActive}
          <!-- One set of controls: the From / To fields replace the search
               bar (and its leftover query) while directions are open. -->
          <DirectionsRouteChips
            searching={searchFocused && mobile.current}
            onSearchFocus={() => (searchFocused = true)}
            onSearchBlur={() => (searchFocused = false)}
            onSearchInput={handleDirectionsSearchInput}
            onDismissSearch={dismissMobileSearch}
          />
        {/if}
        {#if !directionsSearchActive || web.current}
        <div class="map-search-chrome__bar-row">
          {#if mobile.current}
            <button
              type="button"
              class="map-search-chrome__back"
              class:map-search-chrome__back--visible={mobileSearchActive}
              aria-label="Close search"
              tabindex={mobileSearchActive ? 0 : -1}
              onmousedown={(event) => {
                event.preventDefault();
                dismissMobileSearch();
              }}
            >
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
          {/if}
          <div class="map-search-chrome__pill-wrap">
            <div class="map-search-chrome__pill">
              <span
                class="search-icon"
                class:search-icon--hidden={mobileSearchActive}
                aria-hidden="true"
              >
                <DesignIcon name="search" />
              </span>
              <label class="sr-only" for="search">Search campus</label>
              <input
                type="text"
                role="searchbox"
                enterkeyhint="search"
                id="search"
                autocomplete="off"
                value={directionsSearchActive ? "" : draftInput}
                bind:this={searchElement}
                oninput={handleInput}
                onkeydown={handleKeydown}
                onfocus={(event) => {
                  searchFocused = true;
                  // Picking a start, end or extra stop: the box still holds
                  // the destination's name, so select it and the first key
                  // replaces it instead of appending ("IHNF BuildingPhy…").
                  if (directionsStore.picking !== null) {
                    event.currentTarget.select();
                  }
                }}
                onblur={() => {
                  searchFocused = false;
                }}
                aria-controls="search-suggestions"
                aria-autocomplete="list"
                aria-haspopup="listbox"
                placeholder="Search a room, building or class"
              />
              {#if !directionsSearchActive && (draftInput !== "" || queryStore.category !== null) && !sheetOwnsClose}
                <!-- While typing in the overlay the X clears the text; it used to
                     collapse to 0px there, leaving no way to clear. -->
                <button
                  onclick={closeSearchContext}
                  onmousedown={(event) => event.preventDefault()}
                  type="button"
                  class="clear-btn"
                  class:clear-btn--hidden={mobileSearchActive &&
                    draftInput === ""}
                  aria-label={clearSelectionLabel}
                  title={clearSelectionLabel}
                  tabindex={mobileSearchActive && draftInput === "" ? -1 : 0}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    ><line x1="18" y1="6" x2="6" y2="18"></line><line
                      x1="6"
                      y1="6"
                      x2="18"
                      y2="18"
                    ></line></svg
                  >
                </button>
              {/if}
            </div>
          </div>

          {#if !mobile.current && !searchFocused && !directionsSearchActive && !mapTool && !(sheetOwnsClose && !filterOn && (queryStore.category !== "browse" || queryStore.queryValue === "jeepney"))}
            <MapFilterChips />
          {/if}

          {#if showEditorChrome}
            <button
              type="button"
              class="map-search-chrome__editor-btn"
              class:map-search-chrome__editor-btn--editing={mapEditStore.enabled}
              aria-haspopup="dialog"
              aria-label={editorOpenLabel}
              title={editorChipLabel}
              onclick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                openEditorTools();
              }}
            >
              <ShieldCheck size={18} aria-hidden="true" />
              {#if proposalsStore.pendingCount > 0}
                <span class="map-search-chrome__editor-badge" aria-hidden="true"
                  >{proposalsStore.pendingCount}</span
                >
              {/if}
            </button>
          {/if}
        </div>
        {/if}
      </div>

      {#if mobile.current && !searchFocused && !directionsSearchActive && (!sheetOwnsClose || (filterOn && !jeepList))}
        <div class="map-search-chrome__mobile-chips">
          <MapFilterChips />
        </div>
        <LocationNotice />
      {/if}

      {#if showSearchDropdown}
        <!-- svelte-ignore a11y_interactive_supports_focus -->
        <div
          id="search-suggestions"
          class="map-search-chrome__suggestions"
          role="listbox"
          aria-label="Search suggestions"
          onmousedown={(event) => event.preventDefault()}
          in:fade={dropdownFadeIn(reducedMotion.current)}
          out:fade={dropdownFadeOut(reducedMotion.current)}
        >
          <Suggestions
            bind:this={suggestionsRef}
            onDismiss={dismissMobileSearch}
          />
        </div>
      {/if}
    </div>
    {/if}
  </div>
</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .search-root {
    display: contents;
  }

  .search-root.mobile-shell {
    /* Full viewport under staging banner always — idle is transparent so
       map/nav stay clickable; active fades white in (no layout jump). */
    position: fixed;
    top: var(--staging-banner-height, 0px);
    right: 0;
    bottom: 0;
    left: 0;
    z-index: var(--z-search-elevated, 18);
    display: flex;
    flex-direction: column;
    width: 100%;
    background: transparent;
    pointer-events: none;
    transition: background-color var(--motion-duration-micro, 200ms)
      var(--motion-ease-out, ease);
  }

  .search-shell-main {
    min-width: 0;
    max-width: 100%;
  }

  .search-root:not(.mobile-shell) .search-shell-main {
    width: fit-content;
    max-width: 100%;
  }

  /* Mobile redesign (393): search + filters only (Add is bottom-nav FAB). */
  .search-root.mobile-shell .search-shell-main {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    margin: 0;
    padding: max(1rem, var(--staging-banner-gap, 0.5rem))
      max(1rem, env(safe-area-inset-right, 0px))
      0.5rem
      max(1rem, env(safe-area-inset-left, 0px));
    background: transparent;
    border: none;
    border-radius: 0;
    box-shadow: none;
    pointer-events: auto;
    transition: padding var(--motion-duration-micro, 200ms)
      var(--motion-ease-out, ease);
  }

  .search-root.mobile-shell .map-search-chrome--mobile-redesign {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    width: 100%;
    min-height: 0;
    border: none;
    background: transparent;
    box-shadow: none;
    transition: gap var(--motion-duration-micro, 200ms)
      var(--motion-ease-out, ease);
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    .map-search-chrome__bar {
    padding: 0;
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    .map-search-chrome__bar-row {
    align-items: center;
    min-width: 0;
    gap: 0;
    transition: gap var(--motion-duration-micro, 200ms)
      var(--motion-ease-out, ease);
  }

  .search-root.mobile-shell .map-search-chrome__back {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 0;
    height: 2.25rem;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--theme-text, #111);
    opacity: 0;
    pointer-events: none;
    cursor: pointer;
    transition:
      width var(--motion-duration-micro, 200ms) var(--motion-ease-out, ease),
      opacity var(--motion-duration-fast, 150ms) ease,
      margin var(--motion-duration-micro, 200ms) var(--motion-ease-out, ease);
  }

  .search-root.mobile-shell .map-search-chrome__back--visible {
    width: 2.25rem;
    margin-right: 0.5rem;
    opacity: 1;
    pointer-events: auto;
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    .map-search-chrome__pill-wrap {
    width: 100%;
    min-width: 0;
  }

  .search-root.mobile-shell .search-icon {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    overflow: hidden;
    opacity: 1;
    transition:
      width var(--motion-duration-fast, 150ms) ease,
      opacity var(--motion-duration-fast, 150ms) ease,
      margin var(--motion-duration-fast, 150ms) ease;
  }

  .search-root.mobile-shell .search-icon--hidden {
    width: 0;
    margin: 0;
    opacity: 0;
  }

  /* Keeps its 44px hit area without growing the pill: it used to stretch
     the bar from 48px to 70px whenever a filter or result was active, which
     pushed the chips and map down. */
  .search-root.mobile-shell .clear-btn {
    margin-block: -0.75rem;
  }

  .search-root.mobile-shell .clear-btn--hidden {
    width: 0 !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    opacity: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    .map-search-chrome__mobile-chips {
    min-width: 0;
    width: 100%;
  }

  /* Phones: an edge-to-edge strip you swipe, like native map apps. Chips
     run under the screen edge (where a cut-off chip reads as "more") instead
     of stopping beside arrow buttons that left half-chips and uneven gaps. */
  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    :global(.map-filter-chips__scroll) {
    margin-inline: calc(-1 * var(--map-ui-inline, 1rem));
    padding-inline: var(--map-ui-inline, 1rem);
    scroll-padding-inline: var(--map-ui-inline, 1rem);
    mask-image: none;
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    :global(.map-filter-chips__more) {
    display: none;
  }

  .search-root.mobile-shell
    .map-search-chrome--mobile-redesign
    .map-search-chrome__suggestions {
    width: 100%;
    flex: 1 1 auto;
    min-height: 0;
    margin: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    overflow: auto;
    overscroll-behavior: contain;
  }

  .search-root.mobile-shell.search-mobile-active {
    background: var(--theme-surface, #fff);
    pointer-events: auto;
  }

  .search-root.mobile-shell.search-mobile-active .search-shell-main {
    flex: 1 1 auto;
    height: 100%;
    min-height: 100%;
    padding-top: 0.75rem;
    padding-bottom: max(0.75rem, env(safe-area-inset-bottom, 0px));
  }

  .search-root.mobile-shell.search-mobile-active
    .map-search-chrome--mobile-redesign {
    flex: 1 1 auto;
    gap: 0.75rem;
  }

  .search-root.mobile-shell.search-mobile-active
    .map-search-chrome__bar-row {
    gap: 0;
  }

  .search-root.mobile-shell.search-mobile-active
    .map-search-chrome__suggestions
    :global(.suggestions-container) {
    max-height: none;
    padding: 0.25rem 0 1rem;
    border-top: none;
    gap: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .search-root.mobile-shell,
    .search-root.mobile-shell .search-shell-main,
    .search-root.mobile-shell .map-search-chrome--mobile-redesign,
    .search-root.mobile-shell .map-search-chrome__bar-row,
    .search-root.mobile-shell .map-search-chrome__back,
    .search-root.mobile-shell .map-search-chrome__pill,
    .search-root.mobile-shell .map-search-chrome__pill input,
    .search-root.mobile-shell .search-icon,
    .search-root.mobile-shell .map-search-chrome__suggestions {
      transition: none;
    }
  }

  .search-root:not(.mobile-shell) .map-search-chrome {
    width: var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem)));
    max-width: 100%;
    min-width: min(22rem, 100%);
    border: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-radius: var(--map-chrome-radius, 1rem);
    background-color: var(--map-chrome-surface, var(--theme-surface, hsl(5 20% 97%)));
    box-shadow:
      0 1px 3px hsla(0, 0%, 0%, 0.12),
      0 4px 12px hsla(0, 0%, 0%, 0.16),
      0 10px 24px hsla(0, 0%, 0%, 0.1);
    overflow-x: clip;
    overflow-y: visible;
  }

  .map-search-chrome {
    display: flex;
    flex-direction: column;
    min-width: 0;
    max-width: 100%;
    pointer-events: auto;
  }

  .map-search-chrome__bar {
    padding: 0.4375rem 0.625rem;
  }

  .map-search-chrome__bar-row {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
    max-width: 100%;
  }

  .search-root:not(.mobile-shell) .map-search-chrome__bar {
    padding: 0.375rem 0.5rem;
  }

  .map-search-chrome__pill-wrap {
    position: relative;
    flex: 1 1 auto;
    min-width: min(100%, 12rem);
  }

  .map-search-chrome__editor-btn {
    all: unset;
    box-sizing: border-box;
    position: relative;
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    min-width: 2.75rem;
    min-height: 2.75rem;
    border: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(0, 0%, 58%)));
    border-radius: 999px;
    background-color: var(--map-chrome-surface, var(--theme-surface-translucent, rgba(255, 255, 255, 0.98)));
    color: var(--theme-green-text, hsl(160, 84%, 22%));
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }

  .map-search-chrome__editor-btn:hover,
  .map-search-chrome__editor-btn:focus-visible {
    border-color: var(--theme-green-border, hsl(160, 40%, 72%));
    background-color: var(--theme-green-soft, hsl(160, 45%, 96%));
  }

  .map-search-chrome__editor-btn:focus-visible {
    outline: 2px solid var(--theme-green-text, hsl(160, 84%, 22%));
    outline-offset: 1px;
  }

  /* Pinned Planner chip reuses .map-chrome-chip; keep it maroon and collapse
     to icon-only on narrow screens so it always fits beside the search input. */
  .map-search-chrome__planner-btn {
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
  }

  @media (max-width: 30rem) {
    .map-search-chrome__planner-btn {
      padding: 0;
      width: 2.75rem;
      min-width: 2.75rem;
      min-height: 2.75rem;
      justify-content: center;
    }

    .map-search-chrome__planner-label {
      display: none;
    }
  }

  .map-search-chrome__editor-btn--editing {
    border-color: var(--theme-green-text, hsl(160, 84%, 26%));
    background-color: hsl(160, 84%, 26%);
    color: white;
  }

  .map-search-chrome__editor-badge {
    position: absolute;
    top: -0.2rem;
    right: -0.2rem;
    min-width: 1rem;
    height: 1rem;
    padding: 0 0.2rem;
    border-radius: 999px;
    background: var(--theme-accent-fill, hsl(5, 65%, 42%));
    color: white;
    font-size: 0.5625rem;
    font-weight: 700;
    line-height: 1rem;
    text-align: center;
  }

  .map-search-chrome__pill {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    min-height: 2rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
    border-radius: 999px;
    background-color: var(--theme-surface, hsl(0, 0%, 97%));
  }

  .search-root.mobile-shell .map-search-chrome__pill {
    border-color: transparent;
    background-color: var(--theme-surface-2, hsl(0, 0%, 96%));
  }

  .search-icon {
    display: inline-flex;
    flex: 0 0 auto;
    color: var(--theme-text, hsl(0, 0%, 28%));
  }

  .map-search-chrome__pill input {
    flex: 1 1 auto;
    min-width: 8.5rem;
    border: none;
    outline: none;
    font-size: 0.875rem;
    color: var(--theme-text, #18181b);
    background: transparent;
    text-overflow: ellipsis;
  }

  /* Shrinks when the clear button appears; at 15rem it pushed the Add chip
     out of the pill and over the first filter chip. */
  .search-root:not(.mobile-shell) .map-search-chrome__pill input {
    min-width: 6rem;
  }

  .map-search-chrome__pill input::placeholder {
    color: var(--theme-text-2, #6b6b6b);
  }

  .clear-btn {
    all: unset;
    box-sizing: border-box;
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    min-width: 2.75rem;
    min-height: 2.75rem;
    cursor: pointer;
    color: var(--theme-text, hsl(0, 0%, 28%));
    border-radius: 999px;
    padding: 0.125rem;
  }

  .clear-btn:hover,
  .clear-btn:focus-visible {
    background-color: hsla(0, 0%, 0%, 0.08);
  }

  .clear-btn:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: 1px;
  }

  .map-search-chrome__suggestions {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
    max-width: 100%;
    overflow: hidden;
    border-top: 1px solid var(--map-chrome-divider, var(--theme-accent-border, hsl(5 12% 88%)));
  }

  .search-root.search-suggestions-open:not(.mobile-shell)
    .map-search-chrome__bar,
  .search-root.search-suggestions-open:not(.mobile-shell)
    .map-search-chrome__suggestions {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .search-root.search-suggestions-open:not(.mobile-shell):not(
      .events-panel-open
    ):not(.transit-panel-open)
    .map-search-chrome__suggestions {
    border-bottom-left-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
    border-bottom-right-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
  }

  .map-search-chrome__suggestions :global(.suggestions-container) {
    display: flex;
    flex-direction: column;
    border-top: none;
    max-height: min(50dvh, 18rem);
  }

  .map-search-chrome__chips {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 0.375rem;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    -ms-overflow-style: none;
    padding: 0.3125rem 0.625rem 0.3125rem;
    border-top: 1px solid var(--map-chrome-divider, var(--theme-accent-border, hsl(5 12% 88%)));
    transition: border-radius var(--motion-duration-micro)
      var(--motion-ease-out);
  }

  .map-search-chrome__chips > :global(*) {
    flex-shrink: 0;
    min-width: 0;
  }

  .search-root:not(.mobile-shell) .map-search-chrome__chips {
    border-bottom-left-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
    border-bottom-right-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
  }

  .search-root.events-panel-open:not(.mobile-shell) .map-search-chrome__chips,
  .search-root.transit-panel-open:not(.mobile-shell) .map-search-chrome__chips {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .map-search-chrome__chips::-webkit-scrollbar {
    display: none;
  }

  .map-search-chrome__chips :global(.building-filter-bar) {
    flex: 0 0 auto;
    min-width: 0;
    padding: 0;
  }

  .map-search-chrome__chips :global(.term-selector) {
    flex: 0 0 auto;
    min-width: 0;
    max-width: min(100%, 18rem);
  }

  .map-search-chrome__chips :global(.transit-filter-chip) {
    flex: 0 0 auto;
    min-width: 0;
  }

  .map-search-chrome__chips :global(.term-filter-chip) {
    flex: 0 0 auto;
    min-width: 0;
  }

  .map-search-chrome__transit-routes {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
    max-width: 100%;
    padding: 0.3125rem 0.625rem 0.375rem;
    border-top: 1px solid var(--map-chrome-divider, var(--theme-accent-border, hsl(5 12% 88%)));
  }

  .search-root.transit-panel-open:not(.mobile-shell) .map-search-chrome__chips,
  .search-root.transit-panel-open:not(.mobile-shell)
    .map-search-chrome__transit-routes {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .search-root.transit-panel-open:not(.mobile-shell)
    .map-search-chrome__transit-routes {
    border-bottom-left-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
    border-bottom-right-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
  }

  .map-search-chrome__events {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    width: 100%;
    max-width: 100%;
    min-height: 0;
    max-height: min(50dvh, 22rem);
    overflow-x: clip;
    overflow-y: hidden;
    overscroll-behavior: contain;
    border-top: 1px solid var(--map-chrome-divider, var(--theme-accent-border, hsl(5 12% 88%)));
    padding: 0.1875rem 0.625rem 0.4375rem;
    -webkit-overflow-scrolling: touch;
  }

  .search-root.events-panel-open:not(.mobile-shell) .map-search-chrome__events {
    border-bottom-left-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
    border-bottom-right-radius: calc(var(--map-chrome-radius, 1rem) - 1px);
  }

  .map-search-chrome__events :global(.events-section) {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1 1 auto;
    gap: 0;
  }

  .map-search-chrome__events :global(.section-actions--inline) {
    flex: 0 0 auto;
    gap: 0.375rem;
  }

  .map-search-chrome__events :global(.event-list) {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
    gap: 0.375rem;
    margin-top: 0.25rem;
    padding-top: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  /* Fluid desktop search + filter row — Figma: Search | Add | chips | > */
  .search-root:not(.mobile-shell) .map-search-chrome--redesign {
    width: min(100%, calc(100vw - 2rem));
    max-width: none;
    min-width: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    overflow: visible;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__bar {
    padding: 0;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__bar-row {
    align-items: center;
    gap: var(--map-filter-gap, 0.375rem);
    flex-wrap: nowrap;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__pill
    .clear-btn
    svg {
    width: 0.875rem;
    height: 0.875rem;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions {
    width: var(--map-search-width, 26rem);
    max-width: 100%;
    margin-top: 0.5rem;
    border: none;
    border-radius: 1.25rem;
    background: var(--theme-surface, #fff);
    box-shadow: var(--shadow-results, 0 2px 6px rgb(36 37 46 / 0.2));
    overflow: hidden;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestions-container) {
    gap: 0.125rem;
    padding: 1rem 1rem 1.125rem;
    border-top: none;
    max-height: min(60vh, 22rem);
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestions-header) {
    padding: 0.15rem 0.5rem 0.65rem;
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    color: var(--theme-text-muted, #9a9aab);
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestion-row) {
    border-radius: 0.625rem;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestion) {
    min-height: 2.5rem;
    padding: 0.55rem 0.5rem;
    gap: 0.65rem;
    border-radius: 0.625rem;
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestion .text) {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--theme-text, #1a1a1a);
  }

  .search-root:not(.mobile-shell)
    .map-search-chrome--redesign
    .map-search-chrome__suggestions
    :global(.suggestion-remove) {
    width: 2.25rem;
    color: var(--theme-text-muted, #8a8a98);
  }

  .search-root:not(.mobile-shell) .search-shell-main {
    width: var(--map-search-width);
    max-width: none;
  }

  .search-root.mobile-shell.hidden-by-sheet .search-shell-main {
    display: none;
  }

  /* One search field everywhere: 48px tall, 20px icon, 16px text. */
  .map-search-chrome .map-search-chrome__pill {
    box-sizing: border-box;
    width: 100%;
    height: 3rem;
    min-height: 3rem;
    gap: 0.625rem;
    padding: 0 1rem;
    border: none;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: var(--shadow-control);
  }

  .map-search-chrome .map-search-chrome__pill:focus-within {
    box-shadow: 0 0 0 2px var(--theme-focus);
  }

  .map-search-chrome .map-search-chrome__pill input#search {
    min-width: 0;
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.4;
  }

  .map-search-chrome .map-search-chrome__pill input#search::placeholder {
    color: var(--theme-text-muted);
    font-weight: 400;
  }

  .map-search-chrome .search-icon {
    color: var(--theme-accent-text);
  }

  .search-root.mobile-shell.search-input-focused .search-shell-main {
    background: var(--theme-page);
  }

  /* Tablet: filters start right of the 340px search field and run off the
     edge. They sit outside its column, so they are placed on the screen. */
  .search-root:not(.mobile-shell) :global(.map-filter-chips) {
    position: fixed;
    top: calc(var(--staging-banner-height, 0px) + 1.25rem);
    right: 0;
    left: 23.25rem;
  }

  /* Web: the field moves into the top bar, filters stay on the map. */
  @media (min-width: 64rem) {
    .search-root:not(.mobile-shell) .map-search-chrome__pill-wrap {
      position: fixed;
      top: calc(var(--staging-banner-height, 0px) + 0.71875rem);
      left: 1.5rem;
      z-index: 1;
      width: var(--map-search-width);
      max-width: none;
    }

    .search-root:not(.mobile-shell) .map-search-chrome__pill {
      background: var(--theme-soft);
      box-shadow: none;
    }

    .search-root:not(.mobile-shell) :global(.map-filter-chips) {
      top: calc(
        var(--staging-banner-height, 0px) + var(--desktop-top-bar-height) +
          1.5rem
      );
      right: 1.5rem;
      left: 27.75rem;
    }

    .search-root:not(.mobile-shell) .map-search-chrome__editor-btn {
      position: fixed;
      top: calc(var(--staging-banner-height, 0px) + 0.84375rem);
      left: 27.25rem;
      /* Over the top bar it sits in, like the search field. */
      z-index: 1;
    }
  }
</style>
