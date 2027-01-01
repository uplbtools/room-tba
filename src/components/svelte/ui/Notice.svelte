<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";

  /** A short fact that matters right now, on a soft ground. */
  type Props = {
    icon: string;
    title?: string;
    detail?: string;
    /** Something to act on, not just to know. */
    warn?: boolean;
  };

  let { icon, title, detail, warn = false }: Props = $props();
</script>

<div role="status" class:warn>
  <DesignIcon name={icon} />
  <p>{#if title}<strong>{title}</strong>{/if}{detail}</p>
</div>

<style>
  div {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.625rem 0.75rem;
    border-radius: var(--radius-xl);
    background: var(--theme-soft);
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .warn,
  .warn strong {
    background: var(--theme-amber-soft);
    color: var(--theme-amber-text);
  }

  strong {
    display: block;
    color: var(--theme-text);
    font-weight: 600;
    line-height: 1.3;
  }
</style>
