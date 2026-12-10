<script lang="ts">
	import { getGroup, updateMember } from '#lib/functions/planner-groups.remote.js';
	import type { Membership } from '#lib/stores/new/data/FriendsStore.svelte.js';
	import { getFriendsStore, getPlannerStore, getToast } from '#lib/utils/context.js';

	const { membership }: { membership: Membership } = $props();

	const friends = getFriendsStore();
	const plannerStore = getPlannerStore();
	const toast = getToast();
	const plans = $derived(plannerStore.plans.filter((p) => p.termId === membership.termId));
	const planId = $derived(friends.planFor(membership)?.id ?? '');

	async function setVisibility(showClasses: boolean) {
		try {
			await updateMember({
				code: membership.code,
				token: membership.token,
				visibility: showClasses ? 'classes' : 'busy'
			});
			friends.add({ ...membership, showClasses });
			await getGroup(membership.code).refresh();
		} catch {
			toast.show("Couldn't change that. Try again.", 'error');
		}
	}

	function setPlan(id: string) {
		friends.add({ ...membership, planId: id });
		void friends.publishAll();
	}
</script>

<section class="border-t border-border px-3 pt-3" aria-labelledby="group-sharing">
	<h2 id="group-sharing" class="mb-2 text-[0.9375rem] font-semibold text-ink">
		You are {membership.name}
	</h2>
	{#if plans.length > 1}
		<label class="mb-2 flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] text-ink">
			Plan shared
			<select
				class="min-h-11 rounded-lg border border-border-input bg-elevated px-2"
				value={planId}
				onchange={(e) => setPlan(e.currentTarget.value)}
			>
				{#each plans as p (p.id)}<option value={p.id}>Plan {p.label}</option>{/each}
			</select>
		</label>
	{/if}
	<label class="flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] text-ink">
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
			Your latest changes aren't shared yet. We'll retry when you're back online.
		</p>
	{/if}
</section>
