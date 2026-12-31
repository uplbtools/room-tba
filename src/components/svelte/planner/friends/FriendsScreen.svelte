<script lang="ts">
  import { friendsStore } from "@lib/store.svelte";
  import FriendsStart from "./FriendsStart.svelte";
  import GroupScreen from "./GroupScreen.svelte";
</script>

<section
  class="planner-screen friends-screen pointer-events-auto flex min-h-0 min-w-0 flex-1 flex-col self-stretch overflow-hidden bg-[var(--theme-page)] text-ink"
  aria-label="Friends schedule"
>
  {#if friendsStore.openCode}
    {#key friendsStore.openCode}
      <GroupScreen code={friendsStore.openCode} />
    {/key}
  {:else}
    <FriendsStart />
  {/if}
</section>

<style>
  /* Undo Layout's unlayered `button { all: unset }`, which beats Tailwind. */
  :global(.friends-screen button) {
    all: revert-layer;
  }
</style>
