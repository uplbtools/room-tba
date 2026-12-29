<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import NextClass from "./NextClass.svelte";
  import { recentPlaces, openSavedPlace, savedPlaceKey } from "@lib/saved-places.svelte";
  let { height = $bindable(0) }: {height?: number} = $props();
</script>
<aside aria-label="Campus overview" bind:offsetHeight={height}>
  <NextClass />
  {#if recentPlaces.items.length}
    <section>
      <h2>Recently viewed</h2>
      {#each recentPlaces.items.slice(0,3) as place (savedPlaceKey(place))}
        <button type="button" onclick={() => openSavedPlace(place)}>
          <span class="icon"><DesignIcon name="pin" /></span>
          <span>{place.label}{#if place.subtitle}<small>{place.subtitle}</small>{/if}</span>
          <DesignIcon name="chevronright" />
        </button>
      {/each}
    </section>
  {/if}
</aside>
<style>
  aside { display:none; }
  aside:has(section), aside:has(:global(.next-class)) {
    display:block; position:absolute; pointer-events:auto; overflow:auto;
    left:1.5rem; top:calc(var(--desktop-top-bar-height,4rem) + var(--search-block-height,4rem) + 1.5rem);
    width:var(--map-search-width,25rem); max-height:60dvh; padding:1.25rem;
    background:var(--theme-surface); color:var(--theme-text);
    border-radius:1.5rem; box-shadow:var(--shadow-results); z-index:2;
  }
  :global(.next-class) + section { margin-top:1.25rem; border-top:1px solid var(--theme-border); padding-top:1.25rem; }
  h2 { font-weight:600; margin-bottom:0.5rem; }
  button { display:grid; grid-template-columns:auto 1fr auto; align-items:center; gap:0.75rem; width:100%; padding:0.75rem 0.5rem; text-align:left; cursor:pointer; font-weight:600; border-radius:0.75rem; }
  button:hover, .icon { background:var(--theme-page); }
  .icon { padding:0.625rem; border-radius:0.75rem; color:var(--theme-accent-text); }
  small { display:block; font-weight:400; font-size:0.875rem; color:var(--theme-text-2); }
  @media (max-width:48rem) {
    section { display:none; }
    aside:has(section) { display:none; }
    aside:has(:global(.next-class)) { display:block; inset:auto 0 var(--mobile-bottom-nav-height,4rem); width:100%; max-height:38dvh; border-radius:1.5rem 1.5rem 0 0; padding:1rem; }
  }
</style>
