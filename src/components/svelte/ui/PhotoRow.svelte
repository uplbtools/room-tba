<script lang="ts">
  import type { Snippet } from "svelte";

  /** A heading over photo cards that scroll sideways to the sheet's edge. */
  type Props = {
    title: string;
    /** A phone sheet first opens just far enough to show this row. */
    peekEnd?: boolean;
    children: Snippet;
  };

  let { title, peekEnd = false, children }: Props = $props();
</script>

<section aria-label={title} data-sheet-peek-end={peekEnd || undefined}>
  <h3>{title}</h3>
  <ul>{@render children()}</ul>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  ul {
    display: flex;
    gap: 0.625rem;
    margin-inline: calc(-1 * var(--sheet-pad, 1rem));
    padding-inline: var(--sheet-pad, 1rem);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
</style>
