<script lang="ts">
  import type { Snippet } from "svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";

  /** A list row that turns something on and off. The whole row is the switch. */
  type Props = {
    title: string;
    detail?: string;
    icon?: string;
    checked: boolean;
    onclick: () => void;
    /** More to do with it, shown under the row while it is on. */
    children?: Snippet;
  };

  let { title, detail, icon, checked, onclick, children }: Props = $props();
  const id = $props.id();
</script>

<li>
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-labelledby={`${id}-title`}
    aria-describedby={detail ? `${id}-detail` : undefined}
    {onclick}
  >
    {#if icon}
      <span class="icon"><DesignIcon name={icon} size={22} /></span>
    {/if}
    <span class="text">
      <span id={`${id}-title`} class="title">{title}</span>
      {#if detail}<span id={`${id}-detail`} class="detail">{detail}</span>{/if}
    </span>
    <span class="track" aria-hidden="true"></span>
  </button>
  {#if checked}{@render children?.()}{/if}
</li>

<style>
  li:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    box-sizing: border-box;
    width: 100%;
    min-height: 2.75rem;
    padding-block: 0.5rem;
    text-align: left;
    cursor: pointer;
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .icon {
    display: inline-flex;
    color: var(--theme-text-muted);
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.0625rem;
    min-width: 0;
  }

  .title {
    font-weight: 600;
    line-height: 1.3;
  }

  .detail {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .track {
    flex: none;
    box-sizing: border-box;
    width: 3rem;
    height: 1.75rem;
    padding: 0.1875rem;
    border-radius: var(--radius-full);
    background: var(--theme-line-strong);
    transition: background-color 0.15s;
  }

  .track::after {
    content: "";
    display: block;
    width: 1.375rem;
    height: 1.375rem;
    border-radius: 50%;
    background: var(--theme-surface);
    transition: translate 0.15s;
  }

  button[aria-checked="true"] .track {
    background: var(--theme-accent-fill);
  }

  button[aria-checked="true"] .track::after {
    background: #fff;
    translate: 1.25rem 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .track,
    .track::after {
      transition: none;
    }
  }
</style>
