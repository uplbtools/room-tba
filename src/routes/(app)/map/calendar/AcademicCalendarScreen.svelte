<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { fly } from 'svelte/transition';
	import { MediaQuery } from 'svelte/reactivity';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { fullScreenReveal } from '#lib/utils/motion.js';
	import { goto } from '$app/navigation';
	import { getTermStore } from '#lib/utils/context.js';
	import {
		buildEventTimeline,
		buildYearTimeline,
		currentAcademicYearTerms,
		resolveTermWindow,
		termWindowStatus,
		type TermStatus
	} from '#lib/utils/calendar/academic-calendar.js';
	import {
		holidaysWithin,
		milestonesForTerms,
		type CalendarMilestone,
		type MilestoneKind
	} from '#lib/utils/calendar/academic-milestones.js';
	import {
		formatShortDate,
		formatTermDateRange,
		toManilaDateKey
	} from '#lib/utils/term/term-calendar.js';
	import { termChipLabel, termFullLabel } from '#lib/utils/term/term-label.js';

	const termStore = getTermStore();
	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	// One snapshot per open keeps the screen calm and static.
	const today = new Date();

	let screenEl = $state<HTMLDivElement | null>(null);
	let bodyEl = $state<HTMLDivElement | null>(null);

	function close() {
		goto('/map');
	}

	$effect(() => {
		if (!screenEl) return;
		return trapFocus(screenEl, { onEscape: close });
	});

	const activeTerms = $derived(termStore.terms.filter((term) => term.isActive));

	const yearTerms = $derived(currentAcademicYearTerms(activeTerms, today));

	const timeline = $derived(buildYearTimeline(yearTerms, today));

	const timelineHeading = $derived(
		yearTerms[0]?.schoolYear ? `AY ${yearTerms[0].schoolYear.replace('-', ' - ')}` : 'Academic year'
	);

	const todayLabel = today.toLocaleDateString('en-PH', {
		month: 'long',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'Asia/Manila'
	});

	type CardStatus = TermStatus | 'undated';
	const STATUS_LABEL: Record<CardStatus, string> = {
		'in-session': 'In session',
		upcoming: 'Upcoming',
		past: 'Ended',
		undated: 'Dates TBA'
	};

	const cards = $derived(
		activeTerms.map((term) => {
			const window = resolveTermWindow(term);
			const status: CardStatus = window ? termWindowStatus(window, today) : 'undated';
			return { term, window, status };
		})
	);

	const KIND_LABEL: Record<MilestoneKind, string> = {
		deadline: 'Deadline',
		period: 'Period',
		milestone: 'Milestone',
		holiday: 'Holiday'
	};

	const LEGEND: { kind: MilestoneKind; label: string }[] = [
		{ kind: 'deadline', label: 'Deadline' },
		{ kind: 'period', label: 'Period' },
		{ kind: 'milestone', label: 'Milestone' },
		{ kind: 'holiday', label: 'Holiday' }
	];

	const todayKey = toManilaDateKey(today);

	// Registrar milestones for the terms on the strip, plus the official
	// holidays that fall inside it.
	const milestones = $derived(
		timeline
			? [
					...milestonesForTerms(yearTerms.map((term) => term.id)),
					...holidaysWithin(timeline.rangeStart, timeline.rangeEnd)
				]
			: []
	);

	const milestoneTimeline = $derived(timeline ? buildEventTimeline(timeline, milestones) : null);

	// Every card's own registrar dates, so a term can be opened on its own.
	// Keyed off the cards rather than the year strip: a card can sit outside
	// the strip's range and would otherwise open to nothing.
	const milestonesByTerm = $derived.by(() => {
		const byTerm = new Map<number, CalendarMilestone[]>();
		for (const milestone of milestonesForTerms(cards.map((card) => card.term.id))) {
			const existing = byTerm.get(milestone.termId);
			if (existing) existing.push(milestone);
			else byTerm.set(milestone.termId, [milestone]);
		}
		return byTerm;
	});

	function isPast(milestone: CalendarMilestone) {
		return milestone.endsOn < todayKey;
	}

	function dateLabel(milestone: CalendarMilestone) {
		return milestone.startsOn === milestone.endsOn
			? formatShortDate(milestone.startsOn)
			: formatTermDateRange({
					startsOn: milestone.startsOn,
					endsOn: milestone.endsOn
				});
	}

	// Open at today, not at August: bring the first registrar date still ahead
	// to the top of the list, once per open. Past rows stay above it.
	let scrolledToToday = false;
	$effect(() => {
		if (scrolledToToday || !bodyEl || !milestoneTimeline) return;
		const next = bodyEl.querySelector<HTMLElement>(
			'.acal-milestones .acal-milestone:not(.acal-milestone--past)'
		);
		if (!next) return;
		scrolledToToday = true;
		// The month heading above the row gives it context.
		const anchor = next.closest('.acal-milestones__list')?.previousElementSibling ?? next;
		bodyEl.scrollTop += anchor.getBoundingClientRect().top - bodyEl.getBoundingClientRect().top;
	});

	function markerTitle(entries: CalendarMilestone[]) {
		return entries.map((entry) => `${entry.label}, ${dateLabel(entry)}`).join('\n');
	}
</script>

<div
	bind:this={screenEl}
	class="acal-screen pointer-events-auto z-150 flex min-h-0 min-w-0 flex-auto flex-col gap-3 self-stretch overflow-hidden"
	role="dialog"
	aria-modal="true"
	aria-labelledby="acal-screen-title"
	in:fly={fullScreenReveal(reducedMotion.current)}
>
	<header class="-ml-2 flex items-center gap-1">
		<button
			type="button"
			class="acal-back"
			onclick={close}
			aria-label="Back to map"
			title="Back to map"
		>
			<ChevronLeft size={22} aria-hidden="true" />
		</button>
		<h1 class="acal-title m-0 text-[1.25rem] font-extrabold" id="acal-screen-title">
			Academic calendar
		</h1>
	</header>

	<!-- The caveat's headline stays visible (#408); the detail is one tap
       away instead of a quarter of the screen. -->
	<details class="acal-about max-w-[52rem]">
		<summary
			class="inline-flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold focus-visible:outline-offset-2"
			>May differ from the official UPLB academic calendar</summary
		>
		<p class="acal-note m-0 text-[0.8125rem]" role="note">
			Term windows are community-maintained per CRS term. The dated rows below are read from the
			Office of the University Registrar's published calendar. Verify anything you're relying on
			with the Registrar.
		</p>
	</details>

	<div
		class="flex flex-1 flex-col gap-5 overflow-y-auto pb-4 [@media(max-width:48rem)]:pb-[calc(1rem+var(--mobile-bottom-nav-height,4.5rem)+env(safe-area-inset-bottom,0px))]"
		bind:this={bodyEl}
	>
		{#if !termStore.loaded}
			<p class="acal-status m-0 text-[0.875rem]" role="status">Loading terms…</p>
		{:else if activeTerms.length === 0}
			<p class="acal-status m-0 text-[0.875rem]">There are no academic terms available.</p>
		{:else}
			{#if timeline}
				<section class="flex max-w-[52rem] flex-col gap-2" aria-label="{timelineHeading} timeline">
					<h2 class="acal-year__heading m-0 text-[0.9375rem] font-bold">{timelineHeading}</h2>
					<div class="acal-strip relative h-16 rounded-[0.625rem]">
						{#each timeline.months as month (month.startPct)}
							<span
								class="acal-month pointer-events-none absolute top-1 h-[calc(100%-0.5rem)] pl-0.75 text-[0.5625rem] leading-none font-semibold [@media(max-width:30rem)]:even:text-[0px]"
								style="left: {month.startPct}%">{month.label}</span
							>
						{/each}
						{#each timeline.segments as segment (segment.term.id)}
							<div
								class="acal-seg acal-seg--{segment.status} absolute bottom-1.5 flex h-7 items-center justify-center overflow-hidden rounded-md"
								style="left: {segment.startPct}%; width: {segment.widthPct}%"
								title="{segment.term.label}: {formatTermDateRange(segment.window)}"
							>
								<span
									class="acal-seg__label relative z-2 overflow-hidden rounded-sm px-1 py-0 text-[0.625rem] font-bold text-ellipsis whitespace-nowrap"
									>{termChipLabel(segment.term)}</span
								>
							</div>
						{/each}
						{#each milestoneTimeline?.markers ?? [] as marker (marker.leftPct)}
							<span
								class="acal-dot acal-dot--{marker.events[0]?.kind ??
									'milestone'} absolute top-[0.9rem] flex size-3 -translate-x-1/2 items-center justify-center rounded-full text-[0.5rem] leading-none font-extrabold"
								class:acal-dot--past={marker.events.every(isPast)}
								style="left: {marker.leftPct}%"
								title={markerTitle(marker.events)}
								aria-hidden="true"
							>
								{#if marker.events.length > 1}{marker.events.length}{/if}
							</span>
						{/each}
						{#if timeline.todayPct !== null}
							<div
								class="acal-today absolute top-0 bottom-0 z-1 w-0.5"
								style="left: {timeline.todayPct}%"
								aria-hidden="true"
							></div>
						{/if}
					</div>
					<p class="acal-caption m-0 text-[0.6875rem] font-semibold">
						Today is {todayLabel} (Asia/Manila)
					</p>
					<ul
						class="acal-legend m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[0.6875rem]"
						aria-label="Timeline legend"
					>
						{#each LEGEND as item (item.kind)}
							<li class="inline-flex items-center gap-1.25">
								<span
									class="acal-key acal-dot--{item.kind} static flex size-3 flex-none items-center justify-center rounded-full text-[0.5rem] leading-none font-extrabold"
									aria-hidden="true"
								></span>
								{item.label}
							</li>
						{/each}
						<li class="inline-flex items-center gap-1.25">
							<span
								class="acal-key static flex size-3 flex-none items-center justify-center rounded-full text-[0.5rem] leading-none font-extrabold"
								aria-hidden="true">2</span
							>
							Dates on the same spot
						</li>
					</ul>
				</section>

				<section
					class="acal-milestones flex max-w-[52rem] flex-col gap-1.5"
					aria-label="Registrar calendar for {timelineHeading}"
				>
					<h2 class="acal-year__heading m-0 text-[0.9375rem] font-bold">
						Registrar calendar for {timelineHeading}
					</h2>
					{#each milestoneTimeline?.months ?? [] as group (group.key)}
						<h3
							class="acal-milestones__month mx-0 mt-1 mb-0 text-[0.75rem] font-bold tracking-[0.04em] uppercase"
						>
							{group.label}
						</h3>
						<ul class="acal-milestones__list m-0 flex list-none flex-col gap-1 p-0">
							{#each group.events as milestone (`${milestone.termId}-${milestone.label}-${milestone.startsOn}`)}
								<li
									class="acal-milestone acal-milestone--{milestone.kind} grid grid-cols-[7.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 rounded-[0.625rem] px-3 py-1.75 [@media(max-width:30rem)]:grid-cols-[minmax(0,1fr)_auto]"
									class:acal-milestone--past={isPast(milestone)}
								>
									<span class="acal-milestone__date text-[0.75rem] font-bold tabular-nums"
										>{dateLabel(milestone)}</span
									>
									<span
										class="acal-milestone__label text-[0.8125rem] font-semibold wrap-anywhere [@media(max-width:30rem)]:col-span-full"
										>{milestone.label}</span
									>
									<span
										class="acal-milestone__kind text-[0.625rem] font-bold tracking-[0.04em] uppercase"
										>{KIND_LABEL[milestone.kind]}</span
									>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="acal-status m-0 text-[0.875rem]">
							There's no registrar calendar published for {timelineHeading} yet.
						</p>
					{/each}
					{#if milestoneTimeline && milestoneTimeline.outOfRangeCount > 0}
						<p class="acal-milestones__note mx-0 mt-1 mb-0 text-[0.6875rem]">
							{milestoneTimeline.outOfRangeCount}
							{milestoneTimeline.outOfRangeCount === 1
								? 'registrar date falls'
								: 'registrar dates fall'}
							outside the months shown, mostly pre-term registration. Every date for a term is in its
							card below.
						</p>
					{/if}
					<p class="acal-milestones__note mx-0 mt-1 mb-0 text-[0.6875rem]">
						These dates come from the Office of the University Registrar's academic calendar for {timelineHeading}.
						Staff-only rows (faculty, University Council and BOR meetings) are omitted.
					</p>
				</section>
			{/if}

			<section class="flex max-w-[52rem] flex-col gap-2" aria-label="Terms">
				{#each cards as card (card.term.id)}
					{@const termMilestones = milestonesByTerm.get(card.term.id) ?? []}
					<!-- Native disclosure: keyboard support and open/close state for
               free, no store needed. The term in session starts open. -->
					<details
						class="acal-card block rounded-[0.625rem] px-3 py-2.5"
						class:acal-card--current={card.status === 'in-session'}
						open={card.status === 'in-session'}
					>
						<summary
							class="acal-card__head flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 after:ml-auto after:size-1.75 after:flex-none after:content-['']"
						>
							<h3 class="acal-card__label m-0 text-[0.875rem] font-bold">
								{termFullLabel(card.term)}
							</h3>
							<span
								class="acal-badge--{card.status} flex-none rounded-full px-1.75 py-0.5 text-[0.625rem] font-bold tracking-[0.04em] uppercase"
								>{STATUS_LABEL[card.status]}</span
							>
						</summary>
						<p class="acal-card__meta m-0 flex flex-wrap gap-x-3 gap-y-1 text-[0.75rem]">
							<span>CRS {card.term.id}</span>
							{#if card.window}
								<span>{formatTermDateRange(card.window)}</span>
							{/if}
							{#if card.term.classCount > 0}
								<span>{card.term.classCount} classes campus-wide</span>
							{/if}
							{#if termMilestones.length > 0}
								<span class="acal-card__hint font-[650]"
									>{termMilestones.length} registrar dates</span
								>
							{/if}
						</p>
						{#if termMilestones.length > 0}
							<ul
								class="acal-card__dates mx-0 mt-2 mb-0 flex list-none flex-col gap-1 px-0 pt-2 pb-0"
							>
								{#each termMilestones as milestone (`${milestone.label}-${milestone.startsOn}`)}
									<li
										class="acal-milestone acal-milestone--{milestone.kind} grid grid-cols-[7.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 rounded-[0.625rem] px-3 py-1.75 [@media(max-width:30rem)]:grid-cols-[minmax(0,1fr)_auto]"
										class:acal-milestone--past={isPast(milestone)}
									>
										<span class="acal-milestone__date text-[0.75rem] font-bold tabular-nums"
											>{dateLabel(milestone)}</span
										>
										<span
											class="acal-milestone__label text-[0.8125rem] font-semibold wrap-anywhere [@media(max-width:30rem)]:col-span-full"
											>{milestone.label}</span
										>
										<span
											class="acal-milestone__kind text-[0.625rem] font-bold tracking-[0.04em] uppercase"
											>{KIND_LABEL[milestone.kind]}</span
										>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="acal-card__empty mx-0 mt-2 mb-0 pt-2 text-[0.75rem]">
								There are no registrar dates published for this term yet.
							</p>
						{/if}
					</details>
				{/each}
			</section>
		{/if}
	</div>
</div>

<style>
	.acal-screen {
		padding: 1rem 1.25rem calc(1rem + env(safe-area-inset-bottom, 0px));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	.acal-back {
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

	.acal-back:hover {
		background: var(--theme-accent-soft, hsl(5, 30%, 94%));
	}

	.acal-back:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.acal-title {
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.acal-about summary {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.acal-about summary:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.acal-note {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.acal-status {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.acal-year__heading {
		color: var(--theme-text, hsl(0, 0%, 20%));
	}

	.acal-strip {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, white);
	}

	.acal-month {
		border-left: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		color: var(--theme-text-muted, hsl(0, 0%, 55%));
	}

	.acal-seg--past {
		background: var(--theme-surface-3, hsl(0, 0%, 90%));
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.acal-seg--upcoming {
		background: var(--theme-accent-soft, hsl(5, 30%, 92%));
		color: var(--theme-accent-text, hsl(5, 40%, 30%));
	}

	.acal-seg--in-session {
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: white;
	}

	/* Above the today line, on the segment's own fill, so the line passes
     behind the label instead of cutting through it. */
	.acal-seg__label {
		background: inherit;
	}

	/* Markers snap to a 5% grid (EVENT_MARKER_STEP_PCT), so this dot must stay
     narrower than 5% of the strip at 320px (~15px) or clusters can touch. */
	.acal-dot,
	.acal-key {
		color: white;
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
	}

	/* A missed deadline costs money, so deadlines read loudest. */
	.acal-dot--deadline {
		background: var(--theme-accent-fill, hsl(5, 72%, 42%));
	}

	.acal-dot--period {
		background: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		box-shadow: inset 0 0 0 2px hsl(5, 53%, 32%);
	}

	.acal-dot--holiday {
		background: hsl(210, 45%, 55%);
	}

	.acal-dot--past {
		background: hsl(0, 0%, 62%);
		color: white;
		box-shadow: none;
	}

	.acal-today {
		background: hsl(210, 80%, 45%);
	}

	.acal-legend {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.acal-caption {
		color: var(--theme-blue-text, hsl(210, 60%, 35%));
	}

	.acal-milestones__month {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.acal-milestone {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, white);
	}

	.acal-milestone--deadline {
		border-color: var(--theme-accent-border, hsl(5, 45%, 78%));
		background: var(--theme-accent-soft, hsl(5, 60%, 98%));
	}

	/* Past dates stay on the calendar, just quieter than what is still ahead. */
	.acal-milestone--past {
		border-color: var(--theme-border, hsl(0, 0%, 90%));
		background: var(--theme-surface, hsl(0, 0%, 97%));
	}

	.acal-milestone__date {
		color: var(--theme-text, hsl(0, 0%, 30%));
	}

	.acal-milestone--past .acal-milestone__date,
	.acal-milestone--past .acal-milestone__label {
		color: var(--theme-text-2, hsl(0, 0%, 48%));
	}

	.acal-milestone__label {
		color: var(--theme-text, hsl(0, 0%, 16%));
	}

	.acal-milestone__kind {
		color: var(--theme-text-muted, hsl(0, 0%, 52%));
	}

	.acal-milestones__note {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	/* block, not flex: a flex <details> puts the disclosure box out of flow. */
	.acal-card {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, white);
	}

	/* Both list-style (on the summary) and this are needed: Safari still uses
     the webkit marker. */
	.acal-card__head::-webkit-details-marker {
		display: none;
	}

	/* Chevron stands in for the marker we just removed. */
	.acal-card__head::after {
		border-right: 2px solid var(--theme-border-strong, hsl(0, 0%, 45%));
		border-bottom: 2px solid var(--theme-border-strong, hsl(0, 0%, 45%));
		transform: rotate(45deg) translate(-0.125rem, -0.125rem);
		transition: transform 120ms ease;
	}

	.acal-card[open] > .acal-card__head::after {
		transform: rotate(-135deg) translate(-0.125rem, -0.125rem);
	}

	.acal-card__dates {
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}

	.acal-card__hint {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.acal-card__empty {
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 92%));
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.acal-card--current {
		border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		background: var(--theme-accent-soft, hsl(5, 53%, 98%));
	}

	.acal-card__label {
		color: var(--theme-text, hsl(0, 0%, 16%));
	}

	.acal-badge--in-session {
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: white;
	}

	.acal-badge--upcoming {
		background: var(--theme-accent-soft, hsl(5, 30%, 92%));
		color: var(--theme-accent-text, hsl(5, 40%, 30%));
	}

	.acal-badge--past,
	.acal-badge--undated {
		background: var(--theme-surface-2, hsl(0, 0%, 92%));
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.acal-card__meta {
		color: var(--theme-text-2, hsl(0, 0%, 42%));
	}

	@media (max-width: 48rem) {
		.acal-screen {
			padding: 0.75rem 0.75rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
		}

		/* Let the scroller run to the bottom edge instead of stopping above an
       empty strip: the bottom-nav inset Entry gives the screen moves inside
       the scroller, so the last card still scrolls clear of the nav. */
		:global(.app-layout .ui-layer) > .acal-screen {
			padding-bottom: 0;
		}
	}
</style>
