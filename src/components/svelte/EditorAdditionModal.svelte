<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import {
    adminAuthStore,
    editorChromeStore,
    mapToolsStore,
  } from "@lib/store.svelte";
  import {
    modalContentDismiss,
    modalContentReveal,
    overlayFade,
  } from "@lib/motion";
  import SuggestAdditionPanel from "@ui/SuggestAdditionPanel.svelte";
  import { MediaQuery } from "svelte/reactivity";

  const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");

  const TITLES: Record<string, string> = {
    create_place: "Add a place",
    create_room: "Add a room",
    create_organization: "Add your org",
  };

  let dialogEl = $state<HTMLDivElement | null>(null);

  function close() {
    editorChromeStore.closeAdditionModal();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") close();
  }

  // No focus trap: this panel is non-modal now (#966). Trapping focus would
  // lock keyboard users out of the very map they are placing a pin on.
  // Escape still closes, via handleKeydown.

  // Same click-outside pattern as AppMenu / TermSelector / OfflineMaps /
  // KeyboardShortcutsPopup: a window-level pointerdown that bails when the
  // event lands inside the dialog. Keeps the dismiss affordance off the
  // static overlay div, which would need its own keyboard handler (a11y).
  //
  // #966 exempts the map surface. Adding a place means looking around and
  // dropping a pin, so a pan or a marker tap is the user working *with* this
  // panel — dismissing there would make the panel unusable. Clicks on other
  // chrome still dismiss, which is what #836 asked for.
  function handleDocumentPointerDown(event: PointerEvent) {
    if (!editorChromeStore.additionModalOpen) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (dialogEl?.contains(target)) return;
    if (target instanceof Element && target.closest(".map")) return;
    close();
  }
</script>

<svelte:window
  onkeydown={handleKeydown}
  onpointerdown={handleDocumentPointerDown}
/>

{#if editorChromeStore.additionModalOpen}
  <div
    class="editor-addition-overlay"
    transition:fade={overlayFade(reducedMotion.current)}
  >
    <div
      bind:this={dialogEl}
      class="editor-addition-frame"
      role="dialog"
      aria-labelledby="editor-addition-title"
      in:fly={modalContentReveal(reducedMotion.current)}
      out:fly={modalContentDismiss(reducedMotion.current)}
    >
      <PanelHeader
        titleId="editor-addition-title"
        title={TITLES[editorChromeStore.additionKind ?? ""] ?? "Add to the map"}
        detail={adminAuthStore.canPublish ? undefined : "An editor checks it first"}
        onback={() => {
          close();
          mapToolsStore.show("contribute");
        }}
        onclose={close}
      />
      <div class="editor-addition-body map-chrome-scroll">
        <SuggestAdditionPanel
          mode={adminAuthStore.canPublish ? "publish" : "proposal"}
          onDismiss={() => editorChromeStore.closeAdditionModal()}
          kindWanted={editorChromeStore.additionKind}
          onRestore={() =>
            editorChromeStore.openAdditionModal(editorChromeStore.additionKind)}
        />
      </div>
    </div>
  </div>
{/if}

<style>
  /* Docked, not centred: placing a pin needs the map visible and live, so the
     overlay itself catches nothing (#966). No backdrop for the same reason. */
  .editor-addition-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-chrome-popover, 17);
    pointer-events: none;
  }

  .editor-addition-frame {
    --top: calc(
      var(--staging-banner-height, 0px) + var(--desktop-top-bar-height, 0px) +
        var(--map-edge, 1rem) + var(--search-block-height, 0px) +
        min(0.75rem, var(--search-block-height, 0px))
    );
    position: absolute;
    top: var(--top);
    left: var(--map-edge, 1rem);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    box-sizing: border-box;
    width: var(--map-search-width, 21.25rem);
    max-height: calc(
      100dvh - var(--top) - var(--mobile-bottom-nav-height, 0px) - 1.5rem
    );
    padding: 1rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-surface);
    box-shadow: var(--shadow-panel);
    color: var(--theme-text);
    pointer-events: auto;
  }

  .editor-addition-body {
    min-height: 0;
    /* Room for focus rings inside the scrolling box. */
    margin: -0.25rem;
    padding: 0.25rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  @media (max-width: 47.99rem) {
    .editor-addition-frame {
      top: auto;
      right: 0;
      bottom: var(--mobile-bottom-nav-height, 4.5rem);
      left: 0;
      width: auto;
      /* Leave a strip of map to pan and drop a pin in. */
      max-height: 60dvh;
      border-radius: 1rem 1rem 0 0;
    }
  }
</style>
