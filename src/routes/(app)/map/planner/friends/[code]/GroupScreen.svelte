<script lang="ts">
	import { isHttpError } from '@sveltejs/kit';
	import { getGroup } from '#lib/functions/planner-groups.remote.js';
	import GroupBody from './GroupBody.svelte';
	import GroupHeader from './GroupHeader.svelte';

	const { code }: { code: string } = $props();
</script>

<section
	class="pointer-events-auto flex min-h-0 min-w-0 flex-1 flex-col self-stretch overflow-hidden bg-card text-body sm:max-w-96 sm:flex-none sm:basis-96 sm:rounded-2xl sm:shadow-lg"
	aria-label="Friends schedule"
>
	<svelte:boundary>
		{#snippet pending()}
			<GroupHeader title="Friends schedule" />
			<div class="flex flex-col gap-3 p-3" aria-busy="true" aria-label="Loading group">
				<div class="flex gap-2">
					{#each [0, 1, 2, 3] as i (i)}
						<div class="h-9 w-24 animate-pulse rounded-full bg-border"></div>
					{/each}
				</div>
				<div class="h-28 animate-pulse rounded-lg bg-border"></div>
				<div class="h-[27rem] animate-pulse rounded-lg bg-border"></div>
			</div>
		{/snippet}
		{#snippet failed(error, reset)}
			<GroupHeader title="Friends schedule" />
			<div class="flex flex-col items-start gap-3 p-4" role="alert">
				{#if isHttpError(error) && error.status === 404}
					<p class="text-[0.9375rem] text-ink">
						This link was reset or doesn't exist. Ask a friend for the new one.
					</p>
				{:else}
					<p class="text-[0.9375rem] text-ink">Couldn't load this group.</p>
					<button
						type="button"
						class="min-h-11 rounded-full border border-border-input bg-elevated px-4 text-[0.9375rem] font-semibold text-ink"
						onclick={reset}>Try again</button
					>
				{/if}
			</div>
		{/snippet}
		{@const view = await getGroup(code)}
		<GroupBody {view} />
	</svelte:boundary>
</section>
