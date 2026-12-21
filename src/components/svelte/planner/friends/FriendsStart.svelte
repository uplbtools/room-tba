<script lang="ts">
  import { friendsStore, termStore } from "@lib/store.svelte";
  import FriendForm from "./FriendForm.svelte";
  import GroupHeader from "./GroupHeader.svelte";

  const termId = $derived(termStore.activeTermId);
</script>

<GroupHeader title="Start a group" sub={termStore.activeTerm?.label ?? ""} />
<div
  class="min-h-0 w-full max-w-lg flex-1 self-center overflow-y-auto overscroll-contain p-4"
>
  {#if friendsStore.memberships.length > 0}
    <h2 class="mb-1 text-[0.9375rem] font-semibold text-ink">Your groups</h2>
    <ul class="mb-5 list-none p-0">
      {#each friendsStore.memberships as m (m.code)}
        <li>
          <button
            type="button"
            class="flex min-h-11 w-full cursor-pointer items-center rounded-lg px-1 text-[0.9375rem] text-ink hover:bg-border/60"
            onclick={() => friendsStore.open(m.code)}>{m.groupName}</button
          >
        </li>
      {/each}
    </ul>
    <h2 class="mb-3 text-[0.9375rem] font-semibold text-ink">
      Start another group
    </h2>
  {/if}
  {#if termId === null}
    <p class="text-sm text-muted">Loading terms...</p>
  {:else}
    <FriendForm {termId} />
  {/if}
  <p class="mt-4 text-[0.8125rem] text-muted">
    Friends join with a link. Nobody needs an account.
  </p>
</div>
