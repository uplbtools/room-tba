<script lang="ts">
  /** Two or three choices on one track: place tabs, and how a list is sorted. */
  type Tab = { id: string; label: string };
  type Props = {
    tabs: Tab[];
    active: string;
    onselect: (id: string) => void;
    label?: string;
  };
  const { tabs, active, onselect, label = "Place sections" }: Props = $props();
</script>

<div class="track" role="tablist" aria-label={label}>
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      class:active={active === tab.id}
      aria-selected={active === tab.id}
      onclick={() => onselect(tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<style>
  .track {
    display: flex;
    gap: 0.25rem;
    padding: 0.25rem;
    border-radius: var(--radius-2xl);
    background: var(--theme-soft);
  }

  button {
    flex: 1 1 0;
    min-width: 0;
    height: 2.75rem;
    border-radius: 0.625rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    cursor: pointer;
  }

  button:hover {
    color: var(--theme-text);
  }

  .active,
  .active:hover {
    background: var(--theme-surface);
    box-shadow: 0 1px 3px rgb(13 10 9 / 0.14);
    color: var(--theme-accent-text);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
