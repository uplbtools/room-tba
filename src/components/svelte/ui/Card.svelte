<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  let {
    children,
    class: className,
    ...rest
  }: HTMLAttributes<HTMLElement> & { children: Snippet } = $props();
</script>

<!-- Floats on the map. 16px inside on phones and tablets, 20px on web. -->
<section class={["card", className]} {...rest}>{@render children()}</section>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    box-sizing: border-box;
    padding: 1rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--shadow-panel);
  }

  @media (min-width: 64rem) {
    .card {
      gap: 0.875rem;
      padding: 1.25rem;
    }
  }
</style>
