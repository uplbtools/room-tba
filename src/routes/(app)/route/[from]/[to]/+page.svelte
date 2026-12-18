<script lang="ts">
	import { OSM_COPYRIGHT_URL } from '#lib/constants/data-license.js';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
</script>

<main class="mx-auto my-0 w-[min(48rem,calc(100%-2rem))] px-0 pt-8 pb-16">
	<nav class="route-crumb">
		<a class="text-[0.8125rem] font-semibold no-underline" href="/">Room TBA</a>
	</nav>

	<header class="route-head mt-4 pb-5">
		<h1 class="mx-0 mt-1.5 mb-0 text-[clamp(1.5rem,4vw,2.125rem)]/[1.15]">
			{data.fromName} to {data.toName}
		</h1>
		{#if data.stats}
			<p class="route-stats mx-0 mt-2.5 mb-0 flex flex-wrap gap-2 text-[0.9375rem] font-semibold">
				<span>{data.stats.distance}</span>
				<span aria-hidden="true">·</span>
				<span>{data.stats.duration} on foot</span>
			</p>
		{/if}
	</header>

	{#if data.stats}
		<section class="route-body">
			{#if data.aiDescription}
				<p class="mx-0 mt-6 mb-0 text-[1.0625rem]/[1.6]">{data.aiDescription}</p>
			{:else}
				<ol class="mx-0 mt-6 mb-0 flex flex-col gap-2 pl-5 leading-[1.55]">
					{#each data.steps as step, i (i)}
						<li>{step}</li>
					{/each}
				</ol>
			{/if}

			<div class="mt-7 flex flex-wrap gap-2">
				<a
					class="route-btn route-btn--primary rounded-[0.625rem] px-4 py-[0.6rem] text-[0.875rem] font-[650] no-underline"
					href={data.mapUrl}>Open on the map</a
				>
				{#each data.contextLinks as link (link.href)}
					<a
						class="route-btn rounded-[0.625rem] px-4 py-[0.6rem] text-[0.875rem] font-[650] no-underline"
						href={link.href}>{link.label}</a
					>
				{/each}
			</div>

			<p class="route-note mx-0 mt-8 mb-0 text-[0.8125rem]/[1.5]">
				Distance and time come from
				<a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
				footpaths and assume an unhurried walk. Campus shortcuts and closed gates aren't accounted for.
			</p>
		</section>
	{:else}
		<section class="route-body">
			<p class="mx-0 mt-6 mb-0 text-[1.0625rem]/[1.6]">
				{data.samePlace
					? "That's the same place twice. Pick a different destination."
					: 'No walking route could be worked out between these two right now. The routing service may be unavailable.'}
			</p>
			<div class="mt-7 flex flex-wrap gap-2">
				<a
					class="route-btn route-btn--primary rounded-[0.625rem] px-4 py-[0.6rem] text-[0.875rem] font-[650] no-underline"
					href="/">Open the map</a
				>
			</div>
		</section>
	{/if}
</main>

<style>
	.route-crumb a {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.route-head {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 88%));
	}

	.route-stats {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.route-btn {
		border: 1px solid var(--theme-accent-border, hsl(5, 28%, 80%));
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.route-btn--primary {
		border-color: transparent;
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: white;
	}

	.route-note {
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
</style>
