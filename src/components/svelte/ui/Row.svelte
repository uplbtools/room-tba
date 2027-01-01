<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    title: string;
    detail?: string;
    icon?: Snippet;
    /** A small button or a short note on the right. */
    trailing?: Snippet;
    /** Plain text rows (tips), not places or settings. */
    quiet?: boolean;
    /** Makes the whole row tappable. */
    onclick?: () => void;
  };

  let { title, detail, icon, trailing, quiet = false, onclick }: Props = $props();
</script>

{#snippet content()}
  {#if icon}<span class="icon">{@render icon()}</span>{/if}
  <span class="text">
    <span class="title">{title}</span>
    {#if detail}<span class="detail">{detail}</span>{/if}
  </span>
  {@render trailing?.()}
{/snippet}

<li class:quiet>
  {#if onclick}
    <button type="button" class="row" {onclick}>{@render content()}</button>
  {:else}
    <div class="row">{@render content()}</div>
  {/if}
</li>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    box-sizing: border-box;
    min-height: 2.75rem;
    padding-block: 0.5rem;
  }

  li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  button {
    width: 100%;
    text-align: left;
    cursor: pointer;
  }

  button:hover {
    background: var(--theme-soft);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--theme-text-muted);
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
  }

  .title {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .detail,
  .quiet .title {
    font-size: 0.875rem;
    font-weight: 400;
    line-height: 1.4;
  }

  .detail {
    color: var(--theme-text-muted);
  }
</style>
