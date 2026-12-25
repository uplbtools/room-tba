<script lang="ts">
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import { sidebarStore } from "@lib/store.svelte";
  import type { Snippet } from "svelte";

  type Props = { title: string; sub?: string; menu?: Snippet };
  const { title, sub = "", menu }: Props = $props();
</script>

<header
  class="flex h-14 shrink-0 items-center gap-1 border-b border-border px-1"
>
  <button
    type="button"
    onclick={() => sidebarStore.changeOpened("planner")}
    class="grid size-11 cursor-pointer shrink-0 place-items-center rounded-full text-ink hover:bg-border focus-visible:outline-2 focus-visible:outline-ink"
    aria-label="Back to planner"
  >
    <ChevronLeft size={22} aria-hidden="true" />
  </button>
  <div class="min-w-0 flex-1">
    <h1 class="truncate text-[1.0625rem] leading-tight font-semibold text-ink">
      {title}
    </h1>
    {#if sub}<p class="truncate text-[0.8125rem] leading-tight text-muted">
        {sub}
      </p>{/if}
  </div>
  {@render menu?.()}
</header>
