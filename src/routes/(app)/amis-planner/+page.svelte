<script lang="ts">
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { getPlannerStore, getTermStore } from '#lib/utils/context.js';
	import { resolveSharedPlan } from '#lib/utils/planner/import-shared.js';
	import { decodeSharePlan } from '#lib/utils/planner/share-codec.js';
	import PlannerScreen from '../map/planner/PlannerScreen.svelte';

	const AMIS_ORIGIN = 'https://amis.uplb.edu.ph';
	const IMPORTED_KEY = 'rtba:amis-import';

	const plannerStore = getPlannerStore();
	const termStore = getTermStore();

	async function load() {
		await termStore.init();
		if (!termStore.loaded) {
			throw new Error("The term list couldn't load. Reload the planner to try again.");
		}
		plannerStore.init();
		const raw = page.url.searchParams.get('plan');
		const decoded = decodeSharePlan(raw);
		if (
			raw &&
			decoded &&
			termStore.terms.some((term) => term.id === decoded.termId) &&
			localStorage.getItem(IMPORTED_KEY) !== raw
		) {
			const { sections } = await resolveSharedPlan(decoded);
			termStore.setTerm(decoded.termId);
			plannerStore.importShared(decoded.termId, sections);
			localStorage.setItem(IMPORTED_KEY, raw);
		}
		plannerStore.ensurePlanForActiveTerm();
		if (window.parent !== window) {
			window.parent.postMessage({ type: 'ROOM_TBA_PLANNER_READY' }, AMIS_ORIGIN);
		}
	}

	const ready = browser ? load() : null;
</script>

<main class="flex h-dvh min-w-0">
	{#await ready}
		<p class="m-6" role="status">Loading your class planner…</p>
	{:then}
		<PlannerScreen embedded />
	{:catch cause}
		<p class="m-6" role="alert">{cause.message}</p>
	{/await}
</main>
