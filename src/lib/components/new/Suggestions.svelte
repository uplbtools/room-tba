<script lang="ts">
	import { resolve } from '$app/paths';
	import LoadingIndicator from '#lib/components/LoadingIndicator.svelte';
	// import {
	// 	buildingMatchesTypeFilter,
	// 	dormMatchesTypeFilter
	// } from '#lib/constants/content/categories/building.js';
	// import { getJSONFetch, searchLocalAliases, searchLocalRooms } from '#lib/utils/local/data/utils.js';
	// import { buildEntitySuggestions } from '#lib/utils/search-suggestions.js';
	// import { buildingTypeFilter } from '#lib/stores.svelte.js';
	// import FinalExamSuggestion from './FinalExamSuggestion.svelte';
	// import SearchQuerySuggestion from './SearchQuerySuggestion.svelte';
	import Suggestion from './Suggestion.svelte';
	import { getSearchInfo, getTermStore } from '#lib/utils/context.js';
	import { getClassSuggestions, getUnionSuggestions } from '#lib/functions/search.remote.js';
	import { searchTrail } from '#lib/utils/makiling-trail.js';
	import {
		classSuggestions,
		closeMatchQuery,
		normalizeCourseQuery
	} from '#lib/utils/search-suggestions.js';

	const searchInfo = getSearchInfo();
	const termStore = getTermStore();

	const classesPromise = $derived.by(async () => {
		const course = normalizeCourseQuery(searchInfo.queryValue);
		const termId = termStore.activeTermId;
		if (!course || termId === null) return [];
		return classSuggestions(course, await getClassSuggestions({ termId, course }));
	});

	const suggestionsPromise = $derived.by(async () => {
		if (!searchInfo.hasQuery()) return [];
		const found = await getUnionSuggestions(searchInfo.queryValue);
		const stem = closeMatchQuery(searchInfo.queryValue);
		return found.length === 0 && stem ? getUnionSuggestions(stem) : found;
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
{#if searchInfo.isSearchMode() && searchInfo.hasQuery()}
	<div
		class="suggestions-container search-suggestions absolute top-full left-0 w-full bg-elevated"
		onmousedown={(event) => event.preventDefault()}
	>
		<!-- {:else if suggestedResult.length !== 0} -->
		{#each await suggestionsPromise as { id, name, type }, index (index)}
			<Suggestion category={type} value={name} entityId={id} />
		{/each}
		{#each await classesPromise as { id, value, secondary, roomId } (id)}
			<Suggestion
				category="class"
				{value}
				{secondary}
				href={roomId ? resolve(`/map/rooms/${roomId}`) : undefined}
			/>
		{/each}
		{#each searchTrail(searchInfo.queryValue).slice(0, 3) as hit (hit.target)}
			<Suggestion
				category="trail"
				value={hit.label}
				secondary={hit.secondary}
				href={`${resolve('/map/trail')}?trail=${hit.target}`}
			/>
		{/each}
		<!-- {#if searchInfo.recentSearches.length !== 0}
		<h2 class="suggestions-header">Recent searches</h2> -->
		<!-- Normalize search schema data -->
		<!-- {#each searchInfo.recentSearches as { category, value, eventSlug, id }, index (index)}
			<Suggestion {value} {category} {eventSlug} entityId={id} recent={true} {index} />
		{/each} -->
		<!-- {/if} -->

		<!-- Implement search query suggestion search -->
	</div>
{/if}

<style>
	.suggestions-container {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.375rem 0.5rem 0.625rem;
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		max-height: min(50vh, 18rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		contain: layout style;
	}

	@media (max-width: 48rem) {
		.suggestions-container {
			gap: 0;
			padding: 0.125rem 0 0.5rem;
			border-top: none;
		}

		.suggestions-header {
			padding: 0.5rem 0.25rem;
			font-size: 0.75rem;
		}
	}

	.suggestions-header {
		margin: 0;
		padding: 8px;
		font-family: Figtree, system-ui, sans-serif;
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--theme-text-muted, #7b7c8d);
	}

	@media (min-width: 48.0625rem) {
		.suggestions-container {
			gap: 0;
			padding: 16px 20px;
			border-top: none;
			max-height: min(60vh, 28rem);
		}
	}

	.alias-hint {
		padding: 0.125rem 0.5rem;
		font-size: 0.75rem;
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}

	.alias-hint strong {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.suggestions-status {
		margin: 0;
		padding: 0.5rem 0.75rem;
		font-size: 0.8125rem;
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
</style>
