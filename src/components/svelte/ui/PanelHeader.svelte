<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";

  type Props = {
    title: string;
    detail?: string;
    /** Set when the card or sheet is labelled by this title. */
    titleId?: string;
    onback?: () => void;
    onclose?: () => void;
  };

  let { title, detail, titleId, onback, onclose }: Props = $props();
</script>

<header>
  {#if onback}
    <button type="button" aria-label="Back" onclick={onback}>
      <DesignIcon name="back" size={24} />
    </button>
  {/if}
  <div>
    <h2 id={titleId}>{title}</h2>
    {#if detail}<p>{detail}</p>{/if}
  </div>
  {#if onclose}
    <button type="button" aria-label="Close" onclick={onclose}>
      <DesignIcon name="close" size={24} />
    </button>
  {/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  div {
    flex: 1;
    min-width: 0;
  }

  h2 {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  p {
    margin-top: 0.125rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  /* The icon is 24px; the margin gives back the rest of its 44px tap area. */
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.625rem;
    border-radius: var(--radius-full);
    cursor: pointer;
  }

  button:hover {
    background: var(--theme-soft);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
