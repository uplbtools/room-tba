<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";

  /** A short fact that matters right now, on a soft ground. */
  type Props = { icon: string; title: string; detail: string };

  let { icon, title, detail }: Props = $props();
</script>

<div role="status">
  <DesignIcon name={icon} />
  <p><strong>{title}</strong>{detail}</p>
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

  strong {
    display: block;
    color: var(--theme-text);
    font-weight: 600;
    line-height: 1.3;
  }
</style>
