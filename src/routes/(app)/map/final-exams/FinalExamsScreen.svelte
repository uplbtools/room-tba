<script lang="ts">
	import CalendarX from '@lucide/svelte/icons/calendar-x';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Search from '@lucide/svelte/icons/search';
	import { fly } from 'svelte/transition';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { getFinalExams } from '#lib/functions/final-exams.remote.js';
	import FinalExamsList from '#lib/components/room/FinalExamsList.svelte';
	import TermSelector from '#lib/components/TermSelector.svelte';
	import { getTermStore } from '#lib/utils/context.js';
	import { FINALS_SCOPE_NOTE, formatExamDate } from '#lib/utils/final-exams/final-exams.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { fullScreenReveal } from '#lib/utils/motion.js';
	import { finalsWindowLabel } from '#lib/utils/term/term-calendar.js';
	import type { FinalExamRow } from '#lib/utils/types.js';

	const termStore = getTermStore();
	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	let screenEl = $state<HTMLDivElement | null>(null);
	let filter = $state('');

	function close() {
		goto('/map');
	}

	$effect(() => {
		if (!screenEl) return;
		return trapFocus(screenEl, { onEscape: close });
	});

	const exams = $derived(
		termStore.activeTermId == null
			? Promise.resolve([])
			: getFinalExams({ termId: termStore.activeTermId })
	);

	const finalsWindow = $derived(finalsWindowLabel(termStore.activeTermId));

	function groupByDate(rows: FinalExamRow[], needle: string) {
		const groups = new Map<string, FinalExamRow[]>();
		for (const exam of rows) {
			const match =
				!needle ||
				[exam.courseCode, exam.courseTitle, exam.section, exam.roomCode].some((part) =>
					part?.toUpperCase().includes(needle)
				);
			if (!match) continue;
			const group = groups.get(exam.examDate);
			if (group) group.push(exam);
			else groups.set(exam.examDate, [exam]);
		}
		return [...groups.entries()];
	}
</script>

<div
	bind:this={screenEl}
	class="finals-screen pointer-events-auto z-150 flex min-h-0 min-w-0 flex-[1_1_auto] flex-col gap-3 self-stretch overflow-hidden"
	role="dialog"
	aria-modal="true"
	aria-labelledby="finals-screen-title"
	in:fly={fullScreenReveal(reducedMotion.current)}
>
	<header class="-ml-2 flex items-center gap-1">
		<button
			type="button"
			class="finals-back"
			onclick={close}
			aria-label="Back to map"
			title="Back to map"
		>
			<ChevronLeft size={22} aria-hidden="true" />
		</button>
		<h1 class="finals-title m-0 text-[1.25rem] font-extrabold" id="finals-screen-title">
			Final exams
		</h1>
	</header>

	<div class="flex max-w-[52rem] flex-wrap items-center gap-x-3 gap-y-2">
		{#if termStore.terms.length > 0}
			<TermSelector variant="chip" />
		{/if}
		<details class="finals-about text-[0.8125rem]">
			<summary
				class="inline-flex min-h-11 cursor-pointer items-center font-semibold focus-visible:outline-offset-2"
				>About these times</summary
			>
			<p class="mx-0 mt-0 mb-1 max-w-[52rem]" role="note">{FINALS_SCOPE_NOTE}</p>
		</details>
	</div>

	<svelte:boundary>
		{#snippet pending()}
			<p class="finals-status m-0 text-[0.875rem]" role="status">Loading final exams…</p>
		{/snippet}
		{#snippet failed()}
			<p class="finals-status m-0 text-[0.875rem]" role="alert">Final exams could not load.</p>
		{/snippet}
		{@const rows = await exams}
		{@const byDate = groupByDate(rows, filter.trim().toUpperCase())}
		{#if rows.length > 0}
			<label
				class="finals-search flex max-w-[26rem] items-center gap-2 rounded-[0.625rem] px-3 py-2"
			>
				<Search size={16} aria-hidden="true" />
				<input
					type="search"
					placeholder="Filter by course, section, or room…"
					bind:value={filter}
					aria-label="Filter final exams"
				/>
			</label>
		{/if}

		<div class="flex flex-1 flex-col gap-4 overflow-y-auto pb-4">
			{#if rows.length === 0}
				<div
					class="finals-empty mx-0 my-auto flex flex-col items-center gap-2 px-4 py-8 text-center"
				>
					<CalendarX size={32} aria-hidden="true" />
					<h2 class="finals-empty__title m-0 text-[1rem] font-bold">No schedule published yet</h2>
					<p class="finals-status m-0 max-w-[24rem] text-[0.875rem]">
						The registrar hasn't released final exams for this term.{#if finalsWindow}{' '}The
							academic calendar sets them for
							<span class="whitespace-nowrap">{finalsWindow}</span>.{/if}
					</p>
					<a class="finals-empty__action" href="/map/calendar">See academic calendar</a>
				</div>
			{:else if byDate.length === 0}
				<p class="finals-status m-0 text-[0.875rem]">No exams match “{filter}”.</p>
			{:else}
				{#each byDate as [date, dayExams] (date)}
					<section class="flex max-w-[52rem] flex-col gap-2" aria-label={formatExamDate(date)}>
						<h2 class="finals-day__heading sticky top-0 m-0 px-0 py-1 text-[0.9375rem] font-bold">
							{formatExamDate(date)}
							<span class="finals-day__count font-medium">({dayExams.length})</span>
						</h2>
						<FinalExamsList exams={dayExams} showRoom={true} />
					</section>
				{/each}
			{/if}
		</div>
	</svelte:boundary>
</div>

<style>
	.finals-screen {
		padding: 1rem 1.25rem calc(1rem + env(safe-area-inset-bottom, 0px));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	/* Rules that start with all: unset stay whole here: unlayered, it would
	   override any utility on the same element. */
	.finals-back {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		flex: 0 0 auto;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 999px;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
	}

	.finals-back:hover {
		background: var(--theme-accent-soft, hsl(5, 30%, 94%));
	}

	.finals-back:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.finals-title {
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.finals-about {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.finals-about summary {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.finals-about summary:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.finals-search {
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		background: var(--theme-surface, white);
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.finals-search:focus-within {
		border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.finals-search input {
		all: unset;
		flex: 1;
		font-size: 0.875rem;
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.finals-status {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.finals-empty {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.finals-empty__title {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.finals-empty__action {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		margin-top: 0.25rem;
		padding: 0 1.125rem;
		border-radius: 999px;
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: #fff;
		font-size: 0.875rem;
		font-weight: 700;
		cursor: pointer;
	}

	.finals-empty__action:hover {
		background: var(--theme-accent-fill, hsl(5, 53%, 38%));
	}

	.finals-empty__action:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 2px;
	}

	.finals-day__heading {
		color: var(--theme-text, hsl(0, 0%, 20%));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	.finals-day__count {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	/* Padding stays here: Entry.svelte's unlayered `.ui-layer > :global(.finals-screen)`
	   also sets padding-bottom on mobile. */
	@media (max-width: 48rem) {
		.finals-screen {
			padding: 0.75rem 0.75rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
		}
	}
</style>
