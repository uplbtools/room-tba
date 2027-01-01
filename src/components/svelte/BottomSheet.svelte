<script lang="ts">
  import type { Snippet } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import {
    LANDSCAPE_COMPACT_MEDIA,
    resolveBottomSheetRelease,
    sheetTranslateY,
    type BottomSheetSnap,
  } from "@lib/bottom-sheet-snap";
  import { sidePanelStore } from "@lib/store.svelte";
  import { trapFocus } from "@lib/focus-trap";

  let {
    open = false,
    snap = $bindable<BottomSheetSnap>("peek"),
    peekRatio = 0.48,
    peekFitTo,
    expandedRatio = 0.92,
    fullScreen = false,
    topInset = "0px",
    bottomInset = "0px",
    scrollResetKey,
    contentEl = $bindable(null),
    onDismiss,
    children,
  }: {
    open?: boolean;
    snap?: BottomSheetSnap;
    /** Fraction of the available height used for peek (0–1). */
    peekRatio?: number;
    /**
     * Selector inside the content (e.g. ".entity-actions"). When present,
     * peek ends just below it instead of at peekRatio, never taller than
     * peekRatio and never under PEEK_FIT_MIN_RATIO: on a tall phone a fixed
     * ratio covered a third of the map with photo and body text nobody had
     * scrolled to yet.
     */
    peekFitTo?: string;
    /** Fraction used when expanded — leave a map strip for tap-to-collapse. */
    expandedRatio?: number;
    /**
     * Expanded covers the whole screen behind a back bar and never drags
     * (entity detail). A tap on the peek opens it.
     */
    fullScreen?: boolean;
    topInset?: string;
    bottomInset?: string;
    /**
     * Scroll the body back to the top whenever this changes (another entity
     * opened): a room opened from a long building sheet must start at its
     * own name, not at the parent's scroll offset.
     */
    scrollResetKey?: unknown;
    contentEl?: HTMLElement | null;
    onDismiss?: () => void;
    children: Snippet;
  } = $props();

  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
  /** Phone landscape: a full-height left side panel, no snaps or dragging. */
  const sidePanel = new MediaQuery(LANDSCAPE_COMPACT_MEDIA);

  const DRAG_THRESHOLD = 6;
  const FOLLOW_THRESHOLD = 40;
  const DISMISS_THRESHOLD = 80;
  const FLICK_VELOCITY = 0.55;

  let rootEl = $state<HTMLElement | null>(null);
  let sheetEl = $state<HTMLElement | null>(null);
  let backEl = $state<HTMLElement | null>(null);

  let availableH = $state(0);
  let dragStartY: number | null = null;
  let dragStartTime = 0;
  let dragMoved = false;
  let dragFromHandle = false;
  let dragOffset = $state(0);

  /** Content offset (px from the sheet top) where a fitted peek should end. */
  let peekFitPx = $state<number | null>(null);
  const PEEK_FIT_MIN_RATIO = 0.25;
  const PEEK_FIT_GAP_PX = 12;
  const peekH = $derived(
    Math.round(
      peekFitPx === null
        ? availableH * peekRatio
        : Math.min(
            availableH * peekRatio,
            Math.max(availableH * PEEK_FIT_MIN_RATIO, peekFitPx),
          ),
    ),
  );
  const full = $derived(
    fullScreen && snap === "expanded" && !sidePanel.current,
  );
  const expandedH = $derived(
    Math.round(availableH * (fullScreen ? 1 : expandedRatio)),
  );
  const visibleH = $derived(snap === "expanded" ? expandedH : peekH);
  const baseTranslate = $derived(sheetTranslateY(visibleH, availableH));
  const liveTranslate = $derived(
    Math.min(
      availableH,
      Math.max(0, baseTranslate + dragOffset),
    ),
  );
  const isDragging = $derived(dragStartY !== null && dragMoved);

  function measure() {
    const el = rootEl;
    if (!el) return;
    availableH = Math.max(0, Math.round(el.getBoundingClientRect().height));
  }

  $effect(() => {
    if (!open) return;
    measure();
    const ro = new ResizeObserver(() => measure());
    if (rootEl) ro.observe(rootEl);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  });

  function measurePeekFit() {
    const target =
      peekFitTo && contentEl
        ? // The first selector that matches, not the first match in the page.
          (peekFitTo
            .split(", ")
            .map((selector) => contentEl?.querySelector<HTMLElement>(selector))
            .find(Boolean) ?? null)
        : null;
    if (!target || !sheetEl || !contentEl) {
      peekFitPx = null;
      return;
    }
    // Rects move together with the sheet's translate, so the difference is
    // the target's position in the sheet whatever the current snap.
    const bottom =
      target.getBoundingClientRect().bottom -
      sheetEl.getBoundingClientRect().top +
      contentEl.scrollTop;
    peekFitPx = bottom > 0 ? Math.ceil(bottom + PEEK_FIT_GAP_PX) : null;
  }

  // Re-fit whenever the content changes (another place opened, photos or
  // actions loaded in).
  $effect(() => {
    if (!open || !peekFitTo || !contentEl) {
      peekFitPx = null;
      return;
    }
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measurePeekFit);
    };
    schedule();
    const mo = new MutationObserver(schedule);
    mo.observe(contentEl, { childList: true, subtree: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(contentEl);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      ro.disconnect();
    };
  });

  $effect(() => {
    void scrollResetKey;
    if (contentEl) contentEl.scrollTop = 0;
  });

  $effect(() => {
    if (open) return;
    dragStartY = null;
    dragMoved = false;
    dragOffset = 0;
  });

  function contentScrollTop(): number {
    return contentEl?.scrollTop ?? 0;
  }

  function shouldIgnoreDragTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return true;
    if (target.closest(".bottom-sheet__handle")) return false;
    return Boolean(
      // summary: native <details> disclosures (editor "More fields",
      // calendar term cards) toggle on click; capturing the pointer for a
      // sheet drag swallowed those taps entirely on mobile.
      target.closest(
        "button, a, input, textarea, select, label, summary, [role='button']",
      ),
    );
  }

  function beginDrag(event: PointerEvent, fromHandle: boolean) {
    if (!open || sidePanel.current || full) return;
    dragStartY = event.clientY;
    dragStartTime = performance.now();
    dragMoved = false;
    dragFromHandle = fromHandle;
    dragOffset = 0;
    sheetEl?.setPointerCapture?.(event.pointerId);
  }

  function onHandlePointerDown(event: PointerEvent) {
    event.stopPropagation();
    beginDrag(event, true);
  }

  function onSheetPointerDown(event: PointerEvent) {
    if (shouldIgnoreDragTarget(event.target)) return;
    beginDrag(event, false);
  }

  function onSheetPointerMove(event: PointerEvent) {
    if (dragStartY === null) return;
    const delta = event.clientY - dragStartY;
    if (Math.abs(delta) > DRAG_THRESHOLD) dragMoved = true;
    if (!dragMoved) return;

    if (
      !dragFromHandle &&
      snap === "expanded" &&
      contentScrollTop() > 0
    ) {
      dragStartY = null;
      dragMoved = false;
      dragOffset = 0;
      return;
    }

    dragOffset = delta;
  }

  function onSheetPointerUp(event: PointerEvent) {
    if (dragStartY === null) return;
    const elapsed = performance.now() - dragStartTime;
    const delta = event.clientY - dragStartY;
    const velocity = Math.abs(delta) / Math.max(elapsed, 1);
    const moved = dragMoved;
    const fromHandle = dragFromHandle;

    dragStartY = null;
    dragFromHandle = false;
    dragOffset = 0;

    if (!moved) {
      // setPointerCapture retargets the pointerup to the sheet, so the
      // browser never delivers a click to the handle button. Treat a
      // no-move press on the handle as the tap it is, or the handle can
      // only be dragged, never tapped.
      if (fromHandle) {
        cycleSnap();
        pointerToggledAt = performance.now();
      } else if (fullScreen && snap === "peek") {
        snap = "expanded";
      }
      return;
    }

    const intent = resolveBottomSheetRelease({
      delta,
      velocity,
      snap,
      followThreshold: Math.max(FOLLOW_THRESHOLD, visibleH * 0.12),
      dismissThreshold: Math.max(DISMISS_THRESHOLD, peekH * 0.25),
      flickVelocity: FLICK_VELOCITY,
    });

    if (intent === "expand") snap = "expanded";
    else if (intent === "peek") snap = "peek";
    else if (intent === "dismiss") onDismiss?.();
  }

  function onSheetPointerCancel() {
    dragStartY = null;
    dragMoved = false;
    dragFromHandle = false;
    dragOffset = 0;
  }

  // Keyboard activation (Enter/Space) still arrives as a click; a pointer
  // tap was already handled in onSheetPointerUp, so swallow its echo.
  let pointerToggledAt = 0;
  function onHandleClick() {
    if (performance.now() - pointerToggledAt < 400) return;
    if (dragMoved) {
      dragMoved = false;
      return;
    }
    cycleSnap();
  }

  function cycleSnap() {
    snap = snap === "peek" ? "expanded" : "peek";
  }

  const transitionMs = $derived(reducedMotion.current ? 0 : 320);

  // Full screen is a modal: Tab stays inside and Escape returns to the peek.
  $effect(() => {
    if (!full || !sheetEl) return;
    return trapFocus(sheetEl, {
      onEscape: () => {
        // An open photo viewer inside the sheet closes first.
        if (!sheetEl?.querySelector("dialog[open]")) snap = "peek";
      },
      initialFocus: backEl,
    });
  });

  // Publish where the sheet's top edge rests so map controls can sit just
  // above it (Entry's locate button at peek). The resting snap, not the live
  // drag: controls should not chase the finger.
  $effect(() => {
    if (!open || !rootEl || availableH === 0 || full) return;
    const top = rootEl.getBoundingClientRect().top + baseTranslate;
    const root = document.documentElement;
    root.style.setProperty("--bottom-sheet-top", `${Math.round(top)}px`);
    sidePanelStore.setMobileSheetTop(Math.round(top));
    return () => {
      root.style.removeProperty("--bottom-sheet-top");
      sidePanelStore.setMobileSheetTop(0);
    };
  });
</script>

{#if open}
  <div
    class="bottom-sheet-root"
    class:bottom-sheet-root--side={sidePanel.current}
    class:bottom-sheet-root--full={full}
    class:bottom-sheet-root--preview={fullScreen &&
      snap === "peek" &&
      !sidePanel.current}
    bind:this={rootEl}
    style:--bs-top={topInset}
    style:--bs-bottom={bottomInset}
    style:--bs-duration="{transitionMs}ms"
  >
    <!-- No scrim: the map strip above the sheet stays live, so panning,
         pinching and tapping pins keep working while details are open (GMaps).
         Dismissal is the drag-down past peek plus the search bar's
         "Close details" button. -->

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="bottom-sheet"
      class:bottom-sheet--dragging={isDragging}
      bind:this={sheetEl}
      role={full ? "dialog" : undefined}
      aria-modal={full ? "true" : undefined}
      aria-label={full ? "Place details" : undefined}
      style:transform={sidePanel.current
        ? undefined
        : `translate3d(0, ${liveTranslate}px, 0)`}
      style:height={sidePanel.current ? undefined : `${availableH || 0}px`}
      onpointerdown={onSheetPointerDown}
      onpointermove={onSheetPointerMove}
      onpointerup={onSheetPointerUp}
      onpointercancel={onSheetPointerCancel}
      onlostpointercapture={onSheetPointerCancel}
    >
      {#if full}
        <div class="bottom-sheet__bar">
          <button
            type="button"
            class="bottom-sheet__back"
            bind:this={backEl}
            aria-label="Back to map"
            onclick={() => (snap = "peek")}
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
        </div>
      {:else if !sidePanel.current}
      <button
        type="button"
        class="bottom-sheet__handle"
        aria-label={snap === "expanded" ? "Collapse details" : "Expand details"}
        aria-expanded={snap !== "peek"}
        onclick={onHandleClick}
        onpointerdown={onHandlePointerDown}
      >
        <span class="bottom-sheet__grab" aria-hidden="true"></span>
      </button>
      {/if}

      <div class="bottom-sheet__body" bind:this={contentEl}>
        {@render children()}
      </div>
    </div>
  </div>
{/if}

<style>
  .bottom-sheet-root {
    /* Full width, no side gutter. The bottom is the caller's bottomInset:
       place sheets stop above the bottom nav so Map, Planner, Today and You
       stay reachable. */
    position: fixed;
    top: var(--bs-top, 0px);
    right: 0;
    bottom: var(--bs-bottom, 0px);
    left: 0;
    /* Above map-tools + bottom nav so locate/3D/zoom never paint over it. */
    z-index: var(--z-mobile-sheet, 16);
    pointer-events: none;
    /* The sheet is full height and translated down to its snap; with a
       bottom inset (browse lists stop above the bottom nav) the translated
       part must not paint over what sits below. Top stays open for the
       shadow. */
    clip-path: inset(-2rem 0 0 0);
  }

  .bottom-sheet {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    /* Grounded: round only the top; flush to the screen bottom edge. */
    border-radius: var(--radius-2xl) var(--radius-2xl) 0 0;
    background: var(--theme-surface, #fff);
    box-shadow: 0 -4px 24px rgb(13 10 9 / 0.14);
    pointer-events: auto;
    touch-action: none;
    will-change: transform;
    transition: transform var(--bs-duration, 320ms)
      var(--motion-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
  }

  .bottom-sheet--dragging {
    transition: none;
  }

  .bottom-sheet__handle {
    display: flex;
    flex: 0 0 auto;
    align-items: flex-start;
    justify-content: center;
    position: relative;
    z-index: 5;
    /* Takes 16px of the sheet but is 44px to grab: the rest lies over the
       middle of the title, which is not tappable. */
    align-self: center;
    width: 50%;
    min-height: 2.75rem;
    margin: 0 0 -1.75rem;
    padding: 0.375rem 0 0;
    border: none;
    background: transparent;
    cursor: grab;
    touch-action: none;
  }

  .bottom-sheet__handle:active {
    cursor: grabbing;
  }

  /* A grabber you can see on both themes: the old surface-3 fill was within
     1.2:1 of the sheet in dark mode. */
  .bottom-sheet__grab {
    display: block;
    width: 2.25rem;
    height: 0.25rem;
    border-radius: 999px;
    background: var(--theme-border-strong, #8e8e93);
  }

  .bottom-sheet__handle:hover .bottom-sheet__grab,
  .bottom-sheet__handle:focus-visible .bottom-sheet__grab {
    background: var(--theme-text-2, #52525b);
  }

  .bottom-sheet__handle:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: -2px;
    border-radius: 1rem 1rem 0 0;
  }

  /* Full screen: a page over the search bar and the bottom nav. */
  .bottom-sheet-root--full {
    top: var(--staging-banner-height, 0px);
    bottom: 0;
    z-index: calc(var(--z-search-elevated, 18) + 1);
    clip-path: none;
  }

  .bottom-sheet-root--full .bottom-sheet {
    border: none;
    border-radius: 0;
    box-shadow: none;
    touch-action: auto;
  }

  .bottom-sheet__bar {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    min-height: 3.5rem;
    padding: env(safe-area-inset-top, 0px) 0.25rem 0;
  }

  /* A place's own header leaves room for Back beside its name. */
  .bottom-sheet:has(:global(.place-sheet-header)) .bottom-sheet__bar {
    position: absolute;
    top: calc(env(safe-area-inset-top, 0px) + 0.875rem);
    left: 0.25rem;
    z-index: 6;
    min-height: 0;
    padding: 0;
  }

  .bottom-sheet-root--full .bottom-sheet:has(:global(.place-sheet-header)) .bottom-sheet__body {
    padding-top: calc(env(safe-area-inset-top, 0px) + 1rem);
  }

  .bottom-sheet-root--full :global(.place-sheet-header .title-row:not(:has(.parent))) {
    padding-left: 2.25rem;
  }

  .bottom-sheet:has(:global(.place-sheet-header .parent)) .bottom-sheet__bar {
    display: none;
  }

  .bottom-sheet__back {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--theme-text, #18181b);
    cursor: pointer;
  }

  .bottom-sheet__back:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: -2px;
  }

  .bottom-sheet__body {
    --sheet-pad: 1rem;
    flex: 1 1 auto;
    min-height: 0;
    overflow-x: clip;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0 var(--sheet-pad)
      max(1rem, env(safe-area-inset-bottom, 0px));
    -webkit-overflow-scrolling: touch;
  }

  /* Keep "1–12 of 13" pinned to the visible sheet bottom while scrolling. */
  .bottom-sheet__body :global(.entity-pagination) {
    position: sticky;
    bottom: 0;
    z-index: 3;
    padding-top: 0.5rem;
    padding-bottom: 0.5rem;
    border-top: 1px solid var(--theme-border, #ececec);
    background: var(--theme-surface, #fff);
  }

  @media (prefers-reduced-motion: reduce) {
    .bottom-sheet {
      transition: none;
    }
  }

  /* Phone landscape: left side panel from under the search bar, sized to its
     content and never past the (icon-only) bottom nav, so the nav never
     covers route cards or the navigation ETA, and the map stays visible to
     the right. The width is repeated by DirectionsRouteChips. */
  .bottom-sheet-root--side {
    right: auto;
    bottom: var(--mobile-bottom-nav-height, 2.75rem);
    left: max(0.375rem, env(safe-area-inset-left, 0px));
    width: min(24rem, 52vw);
    clip-path: none;
  }

  .bottom-sheet-root--side .bottom-sheet {
    top: 0;
    bottom: auto;
    height: auto;
    max-height: calc(100% - 0.375rem);
    padding-top: 0.5rem;
    border-bottom: 1px solid
      var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-radius: var(--map-chrome-radius, 1rem);
    touch-action: auto;
    transition: none;
  }
</style>
