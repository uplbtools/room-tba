<script lang="ts">
  import { groupAction } from "@lib/planner-groups-api";
  import {
    friendsStore as friends,
    plannerStore,
    toastStore as toast,
  } from "@lib/store.svelte";
  import type { Membership } from "@lib/stores/friends-store.svelte";

  type Props = { membership: Membership; onChange: () => Promise<void> };
  const { membership, onChange }: Props = $props();

  const plans = $derived(
    plannerStore.plans.filter((p) => p.termId === membership.termId),
  );
  const planId = $derived(friends.planFor(membership)?.id ?? "");

  async function setVisibility(showClasses: boolean) {
    try {
      await groupAction("update", membership.code, {
        token: friends.token,
        showClasses,
      });
      friends.add({ ...membership, showClasses });
      await onChange();
    } catch {
      toast.show("Couldn't change that. Try again.", "error");
    }
  }

  async function setPlan(id: string) {
    friends.add({ ...membership, planId: id });
    await friends.publishAll();
    await onChange();
  }
</script>

<section
  class="border-t border-border px-3 pt-3"
  aria-labelledby="group-sharing"
>
  <h2 id="group-sharing" class="mb-2 text-[0.9375rem] font-semibold text-ink">
    You are {membership.name}
  </h2>
  {#if plans.length > 1}
    <label
      class="mb-2 flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] text-ink"
    >
      Plan shared
      <select
        class="min-h-11 rounded-lg border border-border-input bg-elevated px-2"
        value={planId}
        onchange={(e) => setPlan(e.currentTarget.value)}
      >
        {#each plans as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
      </select>
    </label>
  {/if}
  <label
    class="flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] text-ink"
  >
    Show my class names and rooms
    <input
      type="checkbox"
      class="size-5 accent-ink"
      checked={membership.showClasses}
      onchange={(e) => setVisibility(e.currentTarget.checked)}
    />
  </label>
  {#if friends.failed.includes(membership.code)}
    <p class="mt-1 text-[0.8125rem] text-muted" role="status">
      Your latest changes aren't shared yet. We'll retry when you're back
      online.
    </p>
  {/if}
</section>
