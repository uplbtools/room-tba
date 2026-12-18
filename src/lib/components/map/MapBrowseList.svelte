<script lang="ts">
	import type { Snippet } from 'svelte';
	import InfoPanel from '#lib/components/new/InfoPanel.svelte';

	type BrowseEntry = { href: string; label: string; description?: string | null };

	const {
		heading,
		entries,
		empty,
		leading
	}: {
		heading: string;
		entries: BrowseEntry[];
		empty?: Snippet;
		leading?: Snippet<[number]>;
	} = $props();
</script>

<InfoPanel>
	<section class="flex flex-col gap-2 overflow-y-auto p-3">
		<h2 class="m-0 text-[0.9375rem] font-bold">{heading}</h2>
		{#if entries.length === 0}
			{#if empty}
				{@render empty()}
			{:else}
				<p class="map-browse__empty m-0 text-[0.8125rem]/[1.5]">
					Campus data is still syncing. This list fills in once the offline cache has caught up.
				</p>
			{/if}
		{:else}
			<ul class="map-browse__list m-0 flex list-none flex-col gap-1.5 p-0">
				{#each entries as entry, i (entry.href)}
					<li class="flex flex-col gap-0.5">
						<a href={entry.href} class="text-[0.875rem] font-semibold no-underline"
							>{@render leading?.(i)}{entry.label}</a
						>
						{#if entry.description}
							<span class="map-browse__description text-[0.75rem]">{entry.description}</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</InfoPanel>

<style>
	.map-browse__empty {
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}

	.map-browse__list a {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.map-browse__description {
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
</style>
