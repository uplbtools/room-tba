<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  const icons = ["search", "pin", "planner"];

  type Props = {
    height?: number;
    ondismiss: () => void;
    /** Opens the full "How Room TBA works" tour. */
    onguide: () => void;
  };

  let { ondismiss, onguide, height = $bindable(0) }: Props = $props();

  const TIPS = [
    "Search a room, building, or course code like CMSC\u00a012.",
    "Tap a pin for details and walking directions.",
    "Add classes in the Planner and their buildings show on the map.",
  ];
</script>

<!-- Non-modal on purpose: the map behind it stays fully usable. -->
<section bind:offsetHeight={height} class="first-run-tips" aria-labelledby="first-run-tips-title">
  <h2 class="first-run-tips__title" id="first-run-tips-title">

    Welcome to Room TBA
  </h2>
  <ul class="first-run-tips__list">
    {#each TIPS as tip, index (tip)}
      {@const Icon = icons[index]}
      <li>{#if Icon}<DesignIcon name={Icon} />{/if}{tip}</li>
    {/each}
  </ul>
  <div class="first-run-tips__actions">
    <button type="button" class="first-run-tips__primary" onclick={ondismiss}>
      Got it
    </button>
    <button type="button" class="first-run-tips__link" onclick={onguide}>How it works</button>
  </div>
</section>

<style>
  section {
    position:fixed; z-index:19; left:0; bottom:var(--mobile-bottom-nav-height,4rem);
    width:100%; max-height:calc(100dvh - var(--mobile-bottom-nav-height,4rem) - 5rem);
    overflow:auto; padding:1rem; pointer-events:auto; color:var(--theme-text);
    background:var(--theme-surface); box-shadow:var(--shadow-results); border-radius:1.5rem 1.5rem 0 0;
  }
  h2 { font-size:1.5rem; font-weight:700; line-height:1.5; }
  ul { display:grid; gap:1rem; margin:1rem 0; }
  li { display:grid; grid-template-columns:1.25rem 1fr; align-items:center; gap:1rem; line-height:1.5; }
  li :global([aria-hidden]) { color:var(--theme-accent-text); }
  .first-run-tips__actions { display:flex; gap:0.5rem; }
  button { display:flex; align-items:center; justify-content:center; cursor:pointer; border-radius:1rem; padding:0.625rem 1rem; white-space:nowrap; font-size:0.875rem; font-weight:600; min-height:2.75rem; line-height:1.25rem; background:var(--theme-surface-3); }
  .first-run-tips__actions button { height:2.75rem; }
  .first-run-tips__primary { flex:1; background:var(--theme-accent-fill); color:white; }
  @media (min-width:48.0625rem) {
    section { left:1.5rem; bottom:auto; top:calc(var(--desktop-top-bar-height,4rem) + 5rem); width:min(25rem,44vw); padding:1.25rem; border-radius:1.5rem; max-height:calc(100dvh - 11rem); }
  }
</style>
