<script lang="ts">
	import { resolve } from '$app/paths';
	import { getFriendsStore, getTermStore } from '#lib/utils/context.js';
	import FriendForm from './FriendForm.svelte';
	import GroupHeader from './[code]/GroupHeader.svelte';

	const termStore = getTermStore();
	const friends = getFriendsStore();
	const termId = $derived(termStore.activeTermId);
	const mine = $derived(friends.memberships.filter((m) => m.termId === termId));
</script>

<section
	class="pointer-events-auto flex min-h-0 min-w-0 flex-1 flex-col self-stretch overflow-hidden bg-card text-body sm:max-w-96 sm:flex-none sm:basis-96 sm:rounded-2xl sm:shadow-lg"
	aria-label="Start a friends group"
>
	<GroupHeader title="Start a group" sub="See when your friends are free" />
	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
		{#if mine.length > 0}
			<h2 class="mb-1 text-[0.9375rem] font-semibold text-ink">Your groups</h2>
			<ul class="mb-5 list-none p-0">
				{#each mine as m (m.code)}
					<li>
						<a
							class="flex min-h-11 items-center justify-between rounded-lg px-1 text-[0.9375rem] text-ink hover:bg-border/60"
							href={resolve(`map/planner/friends/${m.code}`)}>{m.groupName || 'Friends group'}</a
						>
					</li>
				{/each}
			</ul>
			<h2 class="mb-3 text-[0.9375rem] font-semibold text-ink">Start another group</h2>
		{/if}
		{#if termId === null}
			<p class="text-sm text-muted">Loading terms…</p>
		{:else}
			<FriendForm {termId} />
		{/if}
		<p class="mt-4 text-[0.8125rem] text-muted">
			Friends join with a link. Nobody needs an account. <a
				class="underline"
				href={resolve('map/planner')}>Back to planner</a
			>
		</p>
	</div>
</section>
