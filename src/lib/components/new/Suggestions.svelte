<script lang="ts">
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import Suggestion from './Suggestion.svelte';
	import { getSearchInfo, getTermStore } from '#lib/utils/context.js';
	import { getClassSuggestions, getUnionSuggestions } from '#lib/functions/search.remote.js';
	import { searchTrail } from '#lib/utils/makiling-trail.js';
	import type { EntityType } from '#lib/utils/types.js';
	import {
		classSuggestions,
		closeMatchQuery,
		normalizeCourseQuery
	} from '#lib/utils/search-suggestions.js';

	const searchInfo = getSearchInfo();
	const termStore = getTermStore();

	const query = $derived(searchInfo.isSearchMode() ? searchInfo.queryValue.trim() : '');

	type EntitySuggestion = { id: number; name: string; type: EntityType };
	type ClassSuggestion = {
		id: number;
		value: string;
		secondary: string | null;
		roomId: number | null;
		courseCode: string;
	};

	let containerEl = $state<HTMLDivElement | null>(null);
	let unionResults = $state<EntitySuggestion[]>([]);
	let unionFor = $state('');
	let classResults = $state<ClassSuggestion[]>([]);
	let classFor = $state('');
	let classLoading = $state(false);

	const trailResults = $derived(query ? searchTrail(query).slice(0, 3) : []);
	const settled = $derived(
		query !== '' &&
			unionFor === query &&
			classFor === query &&
			!classLoading &&
			searchInfo.type === 'query'
	);
	const hasResults = $derived(
		unionResults.length > 0 || classResults.length > 0 || trailResults.length > 0
	);

	$effect(() => {
		const q = query;
		if (!q) {
			unionResults = [];
			unionFor = '';
			return;
		}
		let cancelled = false;
		void (async () => {
			let found: EntitySuggestion[] = [];
			try {
				found = (await getUnionSuggestions(searchInfo.queryValue)) as EntitySuggestion[];
				const stem = closeMatchQuery(searchInfo.queryValue);
				if (found.length === 0 && stem) {
					found = (await getUnionSuggestions(stem)) as EntitySuggestion[];
				}
			} catch {
				found = [];
			}
			if (cancelled || query !== q) return;
			unionResults = found;
			unionFor = q;
		})();
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const q = query;
		const course = normalizeCourseQuery(q);
		const termId = termStore.activeTermId;
		if (!course || termId === null) {
			classResults = [];
			classFor = q;
			classLoading = false;
			return;
		}
		let cancelled = false;
		classLoading = true;
		void getClassSuggestions({ termId, course })
			.then((rows) => {
				if (cancelled) return;
				classResults = classSuggestions(course, rows);
				classFor = q;
				classLoading = false;
			})
			.catch(() => {
				if (cancelled) return;
				classResults = [];
				classFor = q;
				classLoading = false;
			});
		return () => {
			cancelled = true;
		};
	});

	// --- Keyboard selection -------------------------------------------------
	let activeIndex = $state(-1);
	let pendingMove = $state(0);
	let pendingMoveQuery = '';
	let renderedQuery = '';
	let enterPending = $state(false);
	let enterWaited = $state(false);
	let enterQuery = '';
	let enterTimer: ReturnType<typeof setTimeout> | undefined;

	function getItems(): HTMLElement[] {
		return [
			...(containerEl?.querySelectorAll<HTMLElement>(
				'[data-suggestion-item="true"]:not([disabled])'
			) ?? [])
		];
	}

	function syncActiveDom() {
		const items = getItems();
		if (activeIndex >= items.length) activeIndex = items.length ? items.length - 1 : -1;
		items.forEach((item, index) => {
			if (index === activeIndex) {
				item.dataset.active = 'true';
			} else {
				delete item.dataset.active;
			}
		});
	}

	export function clearActive() {
		activeIndex = -1;
		for (const item of getItems()) {
			delete item.dataset.active;
		}
	}

	export function moveActive(delta: number) {
		if (!settled || query !== renderedQuery) {
			pendingMove = delta;
			pendingMoveQuery = query;
			return;
		}
		const items = getItems();
		if (items.length === 0) {
			return;
		}
		const current = activeIndex >= 0 && activeIndex < items.length ? activeIndex : -1;
		const next =
			current === -1
				? delta > 0
					? 0
					: items.length - 1
				: Math.max(0, Math.min(items.length - 1, current + delta));
		activeIndex = next;
		items.forEach((item, index) => {
			if (index === next) {
				item.dataset.active = 'true';
				if (typeof item.scrollIntoView === 'function') {
					item.scrollIntoView({ block: 'nearest' });
				}
			} else {
				delete item.dataset.active;
			}
		});
	}

	function runEnter() {
		const items = getItems();
		const active = activeIndex >= 0 ? items[activeIndex] : undefined;
		const target = active ?? items[0];
		target?.click();
	}

	function clearEnter() {
		enterPending = false;
		enterWaited = false;
		clearTimeout(enterTimer);
		enterTimer = undefined;
	}

	export function handleEnter() {
		if (!query) return;
		enterQuery = query;
		enterPending = true;
		enterWaited = false;
		clearTimeout(enterTimer);
		enterTimer = setTimeout(() => {
			enterWaited = true;
			if (!enterPending) return;
			enterPending = false;
			runEnter();
		}, 2000);
	}

	$effect(() => {
		if (!enterPending) return;
		const ready = settled;
		if (!ready && !(enterWaited && getItems().length > 0)) return;
		clearEnter();
		runEnter();
	});

	$effect(() => {
		if (query !== enterQuery) {
			enterQuery = query;
			enterPending = false;
			enterWaited = false;
			clearTimeout(enterTimer);
		}
	});

	$effect(() => {
		const nextQuery = query;
		activeIndex = -1;
		if (pendingMoveQuery !== nextQuery) pendingMove = 0;
		for (const item of getItems()) {
			delete item.dataset.active;
		}
	});

	$effect(() => {
		// Re-sync after async results render or query/settlement changes.
		void query;
		void unionFor;
		void classFor;
		void classLoading;
		void unionResults;
		void classResults;
		void trailResults;
		void tick().then(() => {
			if (settled && query) renderedQuery = query;
			if (pendingMove !== 0 && settled) {
				const delta = pendingMove;
				pendingMove = 0;
				pendingMoveQuery = '';
				if (query !== renderedQuery) {
					pendingMove = delta;
					pendingMoveQuery = query;
				} else {
					moveActive(delta);
				}
			} else {
				syncActiveDom();
			}
		});
	});

	$effect(() => () => clearTimeout(enterTimer));
</script>

{#if query}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={containerEl}
		id="search-suggestions"
		class="suggestions-container search-suggestions absolute top-full left-0 w-full bg-elevated"
		role="listbox"
		aria-label="Search suggestions"
		tabindex="-1"
		onmousedown={(event) => event.preventDefault()}
	>
		{#each unionResults as { id, name, type }, index (`entity-${type}-${id}-${index}`)}
			<Suggestion category={type} value={name} entityId={id} />
		{/each}
		{#each classResults as { id, value, secondary, roomId, courseCode } (id)}
			<Suggestion
				category="class"
				{value}
				{secondary}
				href={roomId
					? resolve(`/map/rooms/${roomId}`)
					: `${resolve('/map/planner')}?course=${encodeURIComponent(courseCode)}`}
			/>
		{/each}
		{#each trailResults as hit (hit.target)}
			<Suggestion
				category="trail"
				value={hit.label}
				secondary={hit.secondary}
				href={`${resolve('/map/trail')}?trail=${hit.target}`}
			/>
		{/each}
		{#if !settled && !hasResults}
			<p class="suggestions-status">Searching…</p>
		{:else if settled && !hasResults}
			<p class="suggestions-status">No results for “{query}”</p>
		{/if}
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
	}

	@media (min-width: 48.0625rem) {
		.suggestions-container {
			gap: 0;
			padding: 16px 20px;
			border-top: none;
			max-height: min(60vh, 28rem);
		}
	}

	.suggestions-status {
		margin: 0;
		padding: 0.5rem 0.75rem;
		font-size: 0.8125rem;
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}

	:global(.suggestions-container [data-suggestion-item='true'][data-active='true']) {
		background-color: var(--theme-surface-2, hsl(0, 0%, 93%));
	}
</style>
