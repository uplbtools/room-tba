<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";

  type Props = {
    title: string;
    detail?: string;
    /** Set when the card or sheet is labelled by this title. */
    titleId?: string;
    onback?: () => void;
    /** The page this one belongs to, named over the title. */
    parent?: { label: string; onclick: () => void };
    onclose?: () => void;
  };

  let { title, detail, titleId, onback, parent, onclose }: Props = $props();
</script>

<header>
  {#if onback}
    <button type="button" class="icon" aria-label="Back" onclick={onback}>
      <DesignIcon name="back" size={24} />
    </button>
  {/if}
  <div>
    {#if parent}
      <button type="button" class="parent" onclick={parent.onclick}>
        <DesignIcon name="back" size={16} />
        {parent.label}
      </button>
    {/if}
    <h2 id={titleId} class:big={parent}>{title}</h2>
    {#if detail}<p>{detail}</p>{/if}
  </div>
  {#if onclose}
    <button type="button" class="icon" aria-label="Close" onclick={onclose}>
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

  /* 18px of the sheet, 44px to tap. */
  .parent {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.125rem;
    color: var(--theme-accent-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }

  .parent::after {
    content: "";
    position: absolute;
    inset: -0.8125rem -0.25rem;
  }

  .parent:hover {
    text-decoration: underline;
  }

  /* The icon is 24px; the margin gives back the rest of its 44px tap area. */
  .icon {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.625rem;
    border-radius: var(--radius-full);
    cursor: pointer;
  }

  @media (min-width: 64rem) {
    .big {
      font-size: 1.625rem;
      line-height: 1.2;
    }
  }

  .icon:hover {
    background: var(--theme-soft);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }
</style>
