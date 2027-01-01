<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  /** A 44px pill that turns a filter on and off. */
  type Props = HTMLButtonAttributes & { active: boolean; children: Snippet };

  let { active, children, ...rest }: Props = $props();
</script>

<button type="button" class:active aria-pressed={active} {...rest}>
  {@render children()}
</button>

<style>
  button {
    box-sizing: border-box;
    min-width: 2.75rem;
    height: 2.75rem;
    padding: 0 0.875rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    color: var(--theme-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    white-space: nowrap;
    cursor: pointer;
  }

  button:hover {
    background: var(--theme-soft);
  }

  .active,
  .active:hover {
    border-color: transparent;
    background: var(--theme-accent-fill);
    color: #fff;
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
