<script lang="ts">
	import { resolve } from '$app/paths';
	import { getTermStore } from '#lib/utils/context.js';
	import FriendForm from './FriendForm.svelte';
	import GroupHeader from './[code]/GroupHeader.svelte';

	const termStore = getTermStore();
	const termId = $derived(termStore.activeTermId);
</script>

<section
	class="pointer-events-auto flex min-h-0 min-w-0 flex-1 flex-col self-stretch overflow-hidden bg-card text-body sm:max-w-96 sm:flex-none sm:basis-96 sm:rounded-2xl sm:shadow-lg"
	aria-label="Start a friends group"
>
	<GroupHeader title="Start a group" sub="See when your friends are free" />
	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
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
