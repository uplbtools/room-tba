<script lang="ts">
  import type { ReachedPlace } from "@lib/stores/map-stores.svelte";

  /** How many minutes' walk a place is, or a dot where labels would collide. */
  let {
    place,
    crowded,
  }: { place: ReachedPlace; crowded?: "dot" | "hidden" } = $props();
</script>

<div
  class={[place.kind, crowded]}
  role="img"
  aria-label={`${place.name}, ${place.minutes} min walk`}
>
  {#if !crowded}{place.minutes} min{/if}
</div>

<style>
  div {
    padding: 0.25rem 0.5rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    box-shadow: 0 1px 4px rgb(26 13 13 / 0.2);
    color: var(--theme-accent-text);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    pointer-events: none;
  }

  .dorm {
    color: var(--theme-green-text);
  }

  .dot {
    width: 0.6875rem;
    height: 0.6875rem;
    padding: 0;
    background: var(--theme-pin-class);
    box-shadow:
      0 0 0 1.5px var(--theme-pin-ring),
      0 1px 3px 1.5px rgb(26 13 13 / 0.22);
  }

  .hidden {
    display: none;
  }

  .dot.dorm {
    background: var(--theme-pin-dorm);
  }
</style>
