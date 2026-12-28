<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { sidebarStore } from "@lib/store.svelte";
  import AppMenu from "../status-bar/AppMenu.svelte";
  import { GRADESIM_URL, UPLB_TOOLS_URL } from "@constants/community-links";
  import ThemeSwitch from "../ThemeSwitch.svelte";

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
  <div class="brand">
    <button type="button" aria-label="Room TBA home" onclick={() => go("map")}>
      <img src="/ui/room-tba.png" alt="" width="40" height="40" />
      Room TBA
    </button>
    <a href={UPLB_TOOLS_URL} target="_blank" rel="noopener">by UPLB Tools</a>
  </div>
  <nav class="desktop-top-bar__nav" aria-label="Primary">
    {#each links as link (link.id)}
      <button
        type="button"
        class="desktop-top-bar__link"
        class:desktop-top-bar__link--active={active === link.id}
        aria-current={active === link.id ? "page" : undefined}
        onclick={() => go(link.id)}
      >
        <DesignIcon name={link.id + (active === link.id ? "-filled" : "-line")} size={18} />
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
      <DesignIcon name="external" size={18} />
      <span>GradeSim</span>
    </a>
    <!-- You: account, sign in and everything that is not a tab (the Wiki
         sits under Help & feedback there), the same sheet the phone opens. -->
    <ThemeSwitch variant="toggle" />
    <AppMenu bind:open={menuOpen} {hostTabs} variant="avatar" />
  </nav>
</header>

<style>
  .desktop-top-bar {
    pointer-events: auto;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    height: var(--desktop-top-bar-height);
    padding-inline: clamp(1rem, 1.7vw, 1.5rem);
    background: var(--theme-page);
    color: var(--theme-text);
    z-index: 1;
  }
  .brand { position: relative; padding-left: 3.25rem; }
  .brand img { position: absolute; left: 0; top: 0; background: white; border-radius: 12px; object-fit: contain; }
  .brand button { display:block; font-size:1rem; line-height:1.375rem; font-weight:600; cursor:pointer; }
  .brand a { display:block; font-size:0.75rem; line-height:1rem; color:var(--theme-text-2); }
  nav, nav button, nav a { display:flex; align-items:center; gap:0.5rem; }
  nav button, nav a {
    min-height: 2.5rem;
    padding-inline: 0.75rem;
    border-radius: 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }
  .desktop-top-bar__link--active, nav button:hover, nav a:hover {
    background:var(--theme-accent-soft);
    color:var(--theme-accent-text);
  }
  @media (max-width: 62rem) {
    nav, nav button, nav a { gap: 0.25rem; }
    nav button, nav a { padding-inline: 0.45rem; }
  }
</style>
