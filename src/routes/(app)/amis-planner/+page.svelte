<script lang="ts">
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { getPlannerStore, getTermStore, getToast } from '#lib/utils/context.js';
	import { writeLocalJson } from '#lib/utils/locStorage.js';
	import { resolveSharedPlan } from '#lib/utils/planner/import-shared.js';
	import { PLANNER_PROGRAM_KEY } from '#lib/utils/planner/program-courses.js';
	import { decodeSharePlan } from '#lib/utils/planner/share-codec.js';
	import PlannerScreen from '../map/planner/PlannerScreen.svelte';

	const AMIS_ORIGIN = 'https://amis.uplb.edu.ph';
	const IMPORTED_KEY = 'rtba:amis-import';
	const PROGRAM_CODE_RE = /^[A-Z0-9-]{2,20}$/;

	const plannerStore = getPlannerStore();
	const termStore = getTermStore();
	const toast = getToast();

	let externalProgram = $state('');

	function applyProgram(raw: string | null | undefined) {
		const code = (raw ?? '').trim().toUpperCase();
		if (!PROGRAM_CODE_RE.test(code)) return;
		externalProgram = code;
		writeLocalJson(PLANNER_PROGRAM_KEY, code);
	}

	async function applyIncomingPlan(
		raw: string | null | undefined,
		rawTerm: number | null | undefined,
		dedupe: boolean
	) {
		const decoded = decodeSharePlan(raw ?? null);
		if (
			raw &&
			decoded &&
			termStore.terms.some((term) => term.id === decoded.termId) &&
			(!dedupe || localStorage.getItem(IMPORTED_KEY) !== raw)
		) {
			const { sections } = await resolveSharedPlan(decoded);
			termStore.setTerm(decoded.termId);
			plannerStore.importShared(decoded.termId, sections);
			localStorage.setItem(IMPORTED_KEY, raw);
			return true;
		}
		if (rawTerm && termStore.terms.some((term) => term.id === rawTerm)) {
			termStore.setTerm(rawTerm);
		}
		return false;
	}

	function openGradeSim(payload: { term: number; codes: string[] }) {
		if (window.parent !== window) {
			window.parent.postMessage({ type: 'ROOM_TBA_OPEN_GRADESIM', ...payload }, AMIS_ORIGIN);
		}
	}

	async function onMessage(event: MessageEvent) {
		if (event.origin !== AMIS_ORIGIN || event.source !== window.parent) return;
		const data = event.data as {
			type?: unknown;
			term?: unknown;
			plan?: unknown;
			program?: unknown;
		};
		if (data?.type === 'ROOM_TBA_LIVE_CLASSES') {
			plannerStore.setLiveClasses(data);
			return;
		}
		if (data?.type !== 'ROOM_TBA_IMPORT_PLAN') return;
		await ready?.catch(() => undefined);
		applyProgram(typeof data.program === 'string' ? data.program : null);
		const imported = await applyIncomingPlan(
			typeof data.plan === 'string' ? data.plan : null,
			typeof data.term === 'number' ? data.term : null,
			false
		);
		plannerStore.ensurePlanForActiveTerm();
		if (imported) toast.show('Loaded courses from GradeSim.', 'success');
	}

	async function load() {
		await termStore.init();
		if (!termStore.loaded) {
			throw new Error("The term list couldn't load. Reload the planner to try again.");
		}
		plannerStore.init();
		const { searchParams } = page.url;
		applyProgram(searchParams.get('program'));
		await applyIncomingPlan(
			searchParams.get('plan'),
			Number(searchParams.get('term')) || null,
			true
		);
		plannerStore.ensurePlanForActiveTerm();
		if (window.parent !== window) {
			window.parent.postMessage({ type: 'ROOM_TBA_PLANNER_READY' }, AMIS_ORIGIN);
		}
	}

	const ready = browser ? load() : null;
</script>

<svelte:window onmessage={onMessage} />

<main class="flex h-dvh min-w-0">
	{#await ready}
		<p class="m-6" role="status">Loading your class planner…</p>
	{:then}
		<PlannerScreen embedded {externalProgram} onOpenGradeSim={openGradeSim} />
	{:catch cause}
		<p class="m-6" role="alert">{cause.message}</p>
	{/await}
</main>
