<script lang="ts">
  import { isStagingApp } from "@lib/app-env";

  const visible = $derived(isStagingApp());
</script>

{#if visible}
  <div
    class="staging-banner"
    role="status"
    aria-live="polite"
  >
    <p class="staging-banner__title">
      This is staging. Changes here aren't on production
    </p>
    <p class="staging-banner__sub">
      Edits, contributor sign-ups, and proposals on staging stay in the staging
      database until released to prod via the normal ship pipeline.
    </p>
  </div>
{/if}

<style>
  .staging-banner {
    box-sizing: border-box;
    padding: 0.5rem 0.75rem;
    padding-top: calc(0.5rem + env(safe-area-inset-top, 0px));
    background: var(--theme-amber-soft, hsl(38 92% 94%));
    color: var(--theme-amber-text, hsl(24 62% 18%));
    border-bottom: 2px solid var(--theme-amber-text, hsl(32 78% 42%));
    text-align: center;
  }

  .staging-banner__title {
    margin: 0;
    font-size: 0.8125rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .staging-banner__sub {
    margin: 0.25rem 0 0;
    font-size: 0.6875rem;
    font-weight: 500;
    line-height: 1.35;
    color: var(--theme-amber-text, hsl(24 45% 28%));
  }

  @media (max-width: 47.99rem) {
    .staging-banner {
      text-align: left;
    }

    .staging-banner__sub {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
  }
</style>
