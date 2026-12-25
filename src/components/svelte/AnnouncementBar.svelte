<script lang="ts">
  import Megaphone from "@lucide/svelte/icons/megaphone";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import X from "@lucide/svelte/icons/x";
  import { announcementsStore, modalStore } from "@lib/store.svelte";

  // Info and warning notices stay inside the panel so chrome does not nag (#777).
  const notice = $derived(announcementsStore.barNotice);
  const critical = $derived(notice?.severity === "critical");
</script>

{#if notice}
  <div
    class="announcement-bar"
    class:announcement-bar--update={!critical}
    role={critical ? "alert" : "status"}
  >
    {#if critical}
      <TriangleAlert size={16} aria-hidden="true" />
    {:else}
      <Megaphone size={16} aria-hidden="true" />
    {/if}
    <div class="announcement-bar__text">
      <span class="announcement-bar__title">{notice.title}</span>
      <span class="announcement-bar__body">{notice.body}</span>
    </div>
    <button
      type="button"
      class="announcement-bar__more"
      onclick={() => modalStore.openModal("announcements")}
    >
      Details
    </button>
    <button
      type="button"
      class="announcement-bar__dismiss"
      aria-label="Dismiss announcement"
      onclick={() => announcementsStore.dismiss(notice.id)}
    >
      <X size={16} aria-hidden="true" />
    </button>
  </div>
{/if}

<style>
  .announcement-bar {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    padding-top: calc(0.5rem + env(safe-area-inset-top, 0px));
    background: var(--theme-accent-soft, hsl(0, 70%, 95%));
    color: var(--theme-accent-text, hsl(0, 55%, 22%));
    border-bottom: 2px solid var(--theme-accent-text, hsl(0, 60%, 45%));
  }

  :global(.staging-banner) + .announcement-bar {
    padding-top: 0.5rem;
  }

  .announcement-bar--update {
    background: var(--theme-blue-soft, hsl(210, 20%, 94%));
    color: var(--theme-text, hsl(0, 0%, 15%));
    border-bottom: 1px solid var(--theme-blue-border, hsl(210, 30%, 75%));
  }

  .announcement-bar--update .announcement-bar__body {
    color: var(--theme-text-muted, hsl(0, 0%, 40%));
  }

  .announcement-bar--update .announcement-bar__more {
    border-color: var(--theme-blue-border, hsl(210, 30%, 75%));
  }

  .announcement-bar > :global(svg) {
    flex: 0 0 auto;
  }

  .announcement-bar__text {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.375rem;
    min-width: 0;
    flex: 1 1 auto;
  }

  .announcement-bar__title {
    font-size: 0.8125rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .announcement-bar__body {
    font-size: 0.75rem;
    line-height: 1.35;
    color: var(--theme-accent-text, hsl(0, 40%, 30%));
    /* One line on small screens; the panel has the full text. */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .announcement-bar__more {
    flex: 0 0 auto;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0.25rem 0.5rem;
    border-radius: 0.375rem;
    border: 1px solid var(--theme-accent-text, hsl(0, 60%, 45%));
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .announcement-bar__dismiss {
    flex: 0 0 auto;
    display: inline-flex;
    padding: 0.25rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .announcement-bar__more:focus-visible,
  .announcement-bar__dismiss:focus-visible {
    outline: 2px solid var(--theme-accent-text, hsl(0, 60%, 30%));
    outline-offset: 1px;
  }
</style>
