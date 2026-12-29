<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { sidebarStore } from "@lib/store.svelte";
  import AppMenu from "../status-bar/AppMenu.svelte";

  type TabId = "map" | "planner" | "today";

  let menuOpen = $state(false);
  /** While the menu sheet is open it is the one "you are here"; the tab under
      it must not also look selected. */
  const active = $derived(
    menuOpen
      ? null
      : sidebarStore.panelOpen === "friends"
        ? "planner"
        : sidebarStore.panelOpen,
  );
  const tabs = ["map", "planner", "today"] as const;

  function go(id: TabId) {
    sidebarStore.changeOpened(id);
  }
</script>

<nav class="mobile-bottom-nav" aria-label="Primary">
  <button
    type="button"
    class="mobile-bottom-nav__item"
    class:mobile-bottom-nav__item--active={active === "map"}
    aria-current={active === "map" ? "page" : undefined}
    onclick={() => go("map")}
  >
    <DesignIcon name={active === "map" ? "map-filled" : "map-line"} />
    <span>Map</span>
  </button>

  <button
    type="button"
    class="mobile-bottom-nav__item"
    class:mobile-bottom-nav__item--active={active === "today"}
    aria-current={active === "today" ? "page" : undefined}
    onclick={() => go("today")}
  >
    <DesignIcon name={active === "today" ? "today-filled" : "today-line"} />
    <span>Today</span>
  </button>

  <button
    type="button"
    class="mobile-bottom-nav__item"
    class:mobile-bottom-nav__item--active={active === "planner"}
    aria-current={active === "planner" ? "page" : undefined}
    onclick={() => go("planner")}
  >
    <DesignIcon name={active === "planner" ? "planner-filled" : "planner-line"} />
    <span>Planner</span>
  </button>

  <!-- You: the account plus every destination that is not a tab (Final
       exams, the academic calendar, the changelog, coverage, the leaderboard,
       the review queue; #951). Finals lives there rather than the bar because
       it is seasonal; daily-relevant Today earns the slot. -->
  <AppMenu bind:open={menuOpen} hostTabs={tabs} />
</nav>

<style>
  .mobile-bottom-nav {
    pointer-events: auto;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: center;
    column-gap: 0.15rem;
    width: 100%;
    min-height: 4rem;
    padding: 0.25rem 0.25rem calc(0.25rem + env(safe-area-inset-bottom, 0px));
    border: none;
    border-top: 1px solid var(--theme-accent-border, #f0eaeb);
    background: var(--theme-surface, #fff);
    box-shadow: 0 -2px 12px rgb(0 0 0 / 0.06);
  }

  .mobile-bottom-nav__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    min-width: 0;
    min-height: 3rem;
    margin: 0;
    padding: 0.3rem 0.1rem;
    border: none;
    border-radius: 0.75rem;
    background: transparent;
    color: var(--theme-text-2);
    font: inherit;
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.1;
    cursor: pointer;
  }

  .mobile-bottom-nav__item img,
  .mobile-bottom-nav__item svg {
    width: 1.25rem;
    height: 1.25rem;
    opacity: 0.92;
  }

  .mobile-bottom-nav__item span {
    overflow: hidden;
    max-width: 100%;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mobile-bottom-nav__item--active {
    background: transparent;
    color: var(--theme-accent-text, #8d1437);
  }

  /* AppMenu ships its own chip styling for the status bar; here it has to read
     as the fourth tab, so strip the chip chrome and match .mobile-bottom-nav__item. */
  .mobile-bottom-nav :global(.app-menu) {
    display: flex;
    min-width: 0;
    justify-content: center;
    /* The wrapper is the grid cell; stretch it so the trigger can fill the same
       row box as the sibling tabs and their labels sit on one baseline. */
    align-self: stretch;
  }

  .mobile-bottom-nav :global(.app-menu__trigger) {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    width: 100%;
    min-width: 0;
    /* map-chrome-chip pins a fixed height; unpin it so the trigger grows to the
       same 58px as its siblings instead of sitting 10px short. */
    height: 100%;
    min-height: 3rem;
    margin: 0;
    padding: 0.3rem 0.1rem;
    border: none;
    border-radius: 0.75rem;
    background: transparent;
    box-shadow: none;
    color: var(--theme-text-2);
    font: inherit;
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.1;
  }

  .mobile-bottom-nav :global(.app-menu__trigger svg) {
    width: 1.25rem;
    height: 1.25rem;
    opacity: 0.92;
  }

  .mobile-bottom-nav :global(.app-menu__trigger-label) {
    overflow: hidden;
    max-width: 100%;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Beat map-chrome-chip's :hover (sticky after a tap on touch) so the
     trigger only tints while the menu is actually open. */
  .mobile-bottom-nav
    :global(.app-menu button.app-menu__trigger.map-chrome-chip:hover) {
    background: transparent;
  }

  .mobile-bottom-nav
    :global(.app-menu button.app-menu__trigger.map-chrome-chip[aria-expanded="true"]) {
    background: transparent;
    color: var(--theme-accent-text, #8d1437);
  }

  /* Phone landscape (Jakob audit macro 14): every pixel of height is map, so
     the bar goes icon-only at 44px with four tabs. Labels stay in
     the DOM, visually hidden, so each tab keeps its accessible name. */
  @media (orientation: landscape) and (max-height: 500px) {
    .mobile-bottom-nav {
      grid-template-columns: repeat(
          4,
          minmax(0, 5.5rem)
        );
      justify-content: center;
      column-gap: 0.75rem;
      min-height: 0;
      padding: 0 max(0.5rem, env(safe-area-inset-right, 0px))
        env(safe-area-inset-bottom, 0px)
        max(0.5rem, env(safe-area-inset-left, 0px));
    }

    .mobile-bottom-nav__item,
    .mobile-bottom-nav :global(.app-menu__trigger) {
      position: relative;
      min-height: 2.75rem;
      padding: 0;
    }

    .mobile-bottom-nav__item span,
    .mobile-bottom-nav :global(.app-menu__trigger-label) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

  }
</style>
