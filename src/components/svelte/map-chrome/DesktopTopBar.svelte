<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { sidebarStore } from "@lib/store.svelte";
  import AppMenu from "../status-bar/AppMenu.svelte";
  import { GRADESIM_URL } from "@constants/community-links";

  type NavId = "map" | "planner" | "today";

  const links: { id: NavId; label: string }[] = [
    { id: "map", label: "Map" },
    { id: "today", label: "Today" },
    { id: "planner", label: "Planner" },
  ];

  const hostTabs = links.map((link) => link.id);
  let menuOpen = $state(false);
  /** The open menu is the one "you are here"; mute the tab under it. */
  const active = $derived(
    menuOpen
      ? null
      : sidebarStore.panelOpen === "friends"
        ? "planner"
        : sidebarStore.panelOpen,
  );

  function go(id: NavId) {
    sidebarStore.changeOpened(id);
  }

</script>

<header class="desktop-top-bar" aria-label="App navigation">
  <nav class="desktop-top-bar__nav" aria-label="Primary">
    {#each links as link (link.id)}
      <button
        type="button"
        class="desktop-top-bar__link"
        class:desktop-top-bar__link--active={active === link.id}
        aria-current={active === link.id ? "page" : undefined}
        onclick={() => go(link.id)}
      >
        <DesignIcon name={`${link.id}-line`} size={20} />
        {link.label}
      </button>
    {/each}
    <a
      class="desktop-top-bar__gradesim"
      href={GRADESIM_URL}
      target="_blank"
      rel="noopener"
      title="Open Elbi GradeSim to plan grades and compute GWA"
    >
      <DesignIcon name="external" size={20} />
      <span>GradeSim</span>
    </a>
    <!-- You: account, sign in and everything that is not a tab (the Wiki
         sits under Help & feedback there), the same sheet the phone opens. -->
    <AppMenu bind:open={menuOpen} {hostTabs} variant="avatar" />
  </nav>
</header>

<style>
  .desktop-top-bar {
    pointer-events: auto;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    /* The search field sits in this bar on the map (see Search.svelte). */
    justify-content: flex-end;
    box-sizing: border-box;
    height: var(--desktop-top-bar-height);
    padding-inline: 1.5rem;
    border-bottom: 1px solid var(--theme-line);
    background: var(--theme-surface);
    color: var(--theme-text);
    z-index: 1;
  }

  nav {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  nav > button,
  nav > a {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    height: 2.75rem;
    padding-inline: 1rem;
    border-radius: var(--radius-full);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }

  nav > button:hover,
  nav > a:hover {
    background: var(--theme-soft);
  }

  nav > .desktop-top-bar__link--active,
  nav > .desktop-top-bar__link--active:hover {
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
  }

  nav > button:focus-visible,
  nav > a:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  /* Small laptops: keep clear of the search field. */
  @media (max-width: 71.99rem) {
    nav {
      gap: 0.25rem;
    }

    nav > button,
    nav > a {
      padding-inline: 0.625rem;
    }
  }
</style>
