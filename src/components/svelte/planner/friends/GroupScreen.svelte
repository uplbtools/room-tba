<script lang="ts">
  import { onMount } from "svelte";
  import type { GroupView } from "@lib/planner/group-view";
  import { fetchGroup, GroupRequestError } from "@lib/planner-groups-api";
  import GroupBody from "./GroupBody.svelte";
  import GroupHeader from "./GroupHeader.svelte";

  const { code }: { code: string } = $props();
  let view = $state.raw<GroupView | null>(null);
  let failure = $state<"gone" | "error" | null>(null);

  async function refresh() {
    try {
      view = await fetchGroup(code);
      failure = null;
    } catch (error) {
      if (error instanceof GroupRequestError && error.status === 404)
        failure = "gone";
      else if (view) throw error;
      else failure = "error";
    }
  }

  onMount(refresh);
</script>

{#if failure}
  <GroupHeader title="Friends schedule" />
  <div class="flex flex-col items-start gap-3 p-4" role="alert">
    {#if failure === "gone"}
      <p class="text-[0.9375rem] text-ink">
        This link was reset or doesn't exist. Ask a friend for the new one.
      </p>
    {:else}
      <p class="text-[0.9375rem] text-ink">Couldn't load this group.</p>
      <button
        type="button"
        class="min-h-11 rounded-full border border-border-input bg-elevated px-4 text-[0.9375rem] font-semibold text-ink"
        onclick={refresh}>Try again</button
      >
    {/if}
  </div>
{:else if view}
  <GroupBody {view} {refresh} />
{:else}
  <GroupHeader title="Friends schedule" />
  <div
    class="flex flex-col gap-3 p-3"
    aria-busy="true"
    aria-label="Loading group"
  >
    <div class="flex gap-2">
      {#each [0, 1, 2, 3] as i (i)}
        <div class="h-9 w-24 animate-pulse rounded-full bg-border"></div>
      {/each}
    </div>
    <div class="h-28 animate-pulse rounded-lg bg-border"></div>
    <div class="h-[27rem] animate-pulse rounded-lg bg-border"></div>
  </div>
{/if}
