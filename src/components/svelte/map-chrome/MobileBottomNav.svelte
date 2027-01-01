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
  const tabs = ["map", "today", "planner"] as const;
  const LABELS: Record<TabId, string> = {
    map: "Map",
    today: "Today",
    planner: "Planner",
  };

  function go(id: TabId) {
    sidebarStore.changeOpened(id);
  }
</script>

<nav class="mobile-bottom-nav" aria-label="Primary">
  {#each tabs as id (id)}
    <button
      type="button"
      class="mobile-bottom-nav__item"
      class:mobile-bottom-nav__item--active={active === id}
      aria-current={active === id ? "page" : undefined}
      onclick={() => go(id)}
    >
      <span class="mobile-bottom-nav__icon">
        <DesignIcon name={`${id}-line`} size={22} />
      </span>
      <span class="mobile-bottom-nav__label">{LABELS[id]}</span>
    </button>
  {/each}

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
    width: 100%;
    /* 72px, plus the phone's own home bar. */
    height: calc(4.5rem + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-top: 1px solid var(--theme-line);
    background: var(--theme-surface);
  }

  /* AppMenu ships its own chip styling for the status bar; here it has to read
     as the fourth tab, so its trigger shares every rule with the tabs. */
  .mobile-bottom-nav :global(.app-menu) {
    min-width: 0;
  }

  .mobile-bottom-nav__item,
  .mobile-bottom-nav :global(.app-menu button.app-menu__trigger) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.1875rem;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    height: 100%;
    margin: 0;
    padding: 0.625rem 0 0;
    border: none;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    color: var(--theme-text-muted);
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }

  .mobile-bottom-nav__icon,
  .mobile-bottom-nav :global(.app-menu__trigger-icon),
  .mobile-bottom-nav :global(.app-menu__trigger > .avatar) {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 3.375rem;
    height: 2rem;
    border-radius: var(--radius-full);
  }

  .mobile-bottom-nav__item--active,
  .mobile-bottom-nav
    :global(.app-menu button.app-menu__trigger[aria-expanded="true"]) {
    color: var(--theme-text);
  }

  .mobile-bottom-nav__item--active .mobile-bottom-nav__icon,
  .mobile-bottom-nav
    :global(.app-menu__trigger[aria-expanded="true"] .app-menu__trigger-icon) {
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
  }

  .mobile-bottom-nav__item:focus-visible,
  .mobile-bottom-nav :global(.app-menu button.app-menu__trigger:focus-visible) {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .mobile-bottom-nav__label,
  .mobile-bottom-nav :global(.app-menu__trigger-label) {
    overflow: hidden;
    max-width: 100%;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Phone landscape (Jakob audit macro 14): every pixel of height is map, so
     the bar goes icon-only at 44px with four tabs. Labels stay in
     the DOM, visually hidden, so each tab keeps its accessible name. */
  @media (orientation: landscape) and (max-height: 500px) {
    .mobile-bottom-nav {
      grid-template-columns: repeat(4, minmax(0, 5.5rem));
      justify-content: center;
      column-gap: 0.75rem;
      height: calc(2.75rem + env(safe-area-inset-bottom, 0px));
      padding-inline: max(0.5rem, env(safe-area-inset-left, 0px))
        max(0.5rem, env(safe-area-inset-right, 0px));
    }

    .mobile-bottom-nav__item,
    .mobile-bottom-nav :global(.app-menu button.app-menu__trigger) {
      position: relative;
      justify-content: center;
      padding: 0;
    }

    .mobile-bottom-nav__label,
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
