<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  type Props = HTMLButtonAttributes & {
    kind?: "primary" | "secondary" | "soft";
    /** Regular is 48px tall, small is 44px: the least anyone should tap. */
    size?: "regular" | "small";
    icon?: Snippet;
    /** Renders a link that looks like the button. */
    href?: string;
    target?: "_blank";
    children: Snippet;
  };

  let {
    kind = "primary",
    size = "regular",
    icon,
    href,
    target,
    children,
    type = "button",
    ...rest
  }: Props = $props();
</script>

{#if href}
  <a {href} {target} rel={target && "noopener noreferrer"} class="button {kind} {size}" aria-label={rest["aria-label"]}>
    {@render icon?.()}
    {@render children()}
  </a>
{:else}
  <button {type} class="button {kind} {size}" {...rest}>
    {@render icon?.()}
    {@render children()}
  </button>
{/if}

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    box-sizing: border-box;
    height: 3rem;
    padding: 0 1rem;
    border: 1px solid transparent;
    border-radius: var(--radius-xl);
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color var(--motion-duration-fast, 150ms);
  }

  .small {
    height: 2.75rem;
    padding: 0 0.875rem;
    font-size: 0.875rem;
  }

  .primary {
    background: var(--theme-accent-fill);
    color: #fff;
  }

  .secondary {
    border-color: var(--theme-line);
    background: var(--theme-surface);
    color: var(--theme-text);
  }

  .soft {
    background: var(--theme-accent-soft);
    color: var(--theme-accent-text);
  }

  .primary:hover {
    background: var(--theme-action-hover);
  }

  .primary:active {
    background: var(--theme-action-pressed);
  }

  .secondary:hover {
    background: var(--theme-soft);
  }

  .soft:hover {
    background: var(--theme-action-soft-hover);
  }

  .button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: 2px;
  }

  .button:disabled {
    border-color: transparent;
    background: var(--theme-soft);
    color: var(--theme-text-muted);
    cursor: default;
  }
</style>
