<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import { fly } from 'svelte/transition';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { getRoomWalkMinutes } from '#lib/functions/directions.remote.js';
	import { getPlannerStore, getSearchInfo, getTermStore } from '#lib/utils/context.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { noRoomNeededLabel } from '#lib/amis/room-scheduled-types.js';
	import { fullScreenReveal } from '#lib/utils/motion.js';
	import { buildAgenda, leaveByNote } from '#lib/utils/planner/today-agenda.js';
	import { formatTermDateRange, isDateWithinTerm } from '#lib/utils/term/term-calendar.js';

	const plannerStore = getPlannerStore();
	const searchInfo = getSearchInfo();
	const termStore = getTermStore();
	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	let screenEl = $state<HTMLDivElement | null>(null);

	const offTermNote = $derived.by(() => {
		const term = termStore.activeTerm;
		if (!term || isDateWithinTerm(term, new Date())) return null;
		const range = formatTermDateRange(term);
		return range ? `${term.label} runs ${range}.` : null;
	});
	const sections = $derived(plannerStore.activePlan?.sections ?? []);
	const hasPlan = $derived(sections.length > 0);
	const days = $derived(buildAgenda(offTermNote ? [] : sections));

	const todayLabel = new Date().toLocaleDateString('en-PH', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		timeZone: 'Asia/Manila'
	});

	function close() {
		goto('/map');
	}

	function openRoom(roomCode: string) {
		searchInfo.updateQuery({ type: 'result', category: 'room', value: roomCode });
		close();
	}

	$effect(() => {
		if (!screenEl) return;
		return trapFocus(screenEl, { onEscape: close });
	});
</script>

<div
	bind:this={screenEl}
	class="today-screen pointer-events-auto z-150 flex min-h-0 min-w-0 flex-auto flex-col gap-3 self-stretch overflow-hidden"
	role="dialog"
	aria-modal="true"
	aria-labelledby="today-screen-title"
	in:fly={fullScreenReveal(reducedMotion.current)}
>
	<header class="-ml-2 flex items-center gap-1">
		<button
			type="button"
			class="today-back"
			onclick={close}
			aria-label="Back to map"
			title="Back to map"
		>
			<ChevronLeft size={22} aria-hidden="true" />
		</button>
		<div class="min-w-0">
			<h1 class="today-title m-0 text-[1.25rem]/[1.2] font-extrabold" id="today-screen-title">
				Today
			</h1>
			<p class="today-date m-0 text-[0.8125rem] font-semibold">{todayLabel}</p>
		</div>
	</header>

	{#if offTermNote}
		<p class="today-note m-0 max-w-[52rem] text-[0.8125rem]" role="note">{offTermNote}</p>
	{/if}

	<div class="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pb-4">
		{#if !hasPlan}
			<div
				class="today-empty-plan mx-0 my-auto flex flex-col items-center gap-2 px-4 py-8 text-center"
			>
				<CalendarDays size={32} aria-hidden="true" />
				<h2 class="today-empty-plan__title m-0 text-[1rem] font-bold">Nothing planned yet</h2>
				<p class="m-0 text-[0.875rem]">Add classes to see your day.</p>
				<a href="/map/planner">Open the Planner</a>
			</div>
		{:else}
			{#each days as day (day.dateKey)}
				<section
					class="flex max-w-[52rem] min-w-0 flex-col gap-1.5"
					class:today-day--now={day.isToday}
					class:today-day--weekend={day.isWeekend}
					aria-label="{day.title}, {day.dateLabel}"
				>
					<h2
						class="today-day__heading m-0 flex items-baseline gap-2 px-0 py-1 text-[0.9375rem] font-bold"
					>
						<span class="today-day__title">{day.title}</span>
						<span class="today-day__date text-[0.8125rem] font-medium">{day.dateLabel}</span>
					</h2>
					{#if day.entries.length === 0}
						<p class="today-day__empty m-0 rounded-[0.625rem] px-3 py-2 text-[0.8125rem]">
							{day.emptyLabel}
						</p>
					{:else}
						<ul class="m-0 flex list-none flex-col gap-1.5 p-0">
							{#each day.entries as entry, i (entry.courseCode + entry.section + entry.type + entry.startMin)}
								<li
									class="today-entry grid grid-cols-[10rem_minmax(0,1fr)_auto] items-center gap-2 rounded-[0.625rem] px-3 py-2 [@media(max-width:48rem)]:grid-cols-[minmax(0,1fr)_auto]"
								>
									<span
										class="today-entry__time text-[0.8125rem] font-bold tabular-nums [@media(max-width:48rem)]:col-span-full"
										>{entry.timeLabel}</span
									>
									<span class="flex min-w-0 flex-col">
										<span class="today-entry__course text-[0.875rem] font-bold">
											{entry.courseCode}
											<span class="today-entry__type text-[0.75rem] font-semibold"
												>{entry.type}</span
											>
											<span class="today-entry__section text-[0.75rem] font-semibold"
												>{entry.section}</span
											>
										</span>
										{#if entry.courseTitle}
											<span class="today-entry__course-title text-[0.75rem] wrap-anywhere"
												>{entry.courseTitle}</span
											>
										{/if}
									</span>
									{#if entry.roomCode}
										{@const roomCode = entry.roomCode}
										<button
											type="button"
											class="today-entry__room"
											onclick={() => openRoom(roomCode)}
											title="Open {roomCode} on the map"
										>
											<MapPin size={14} aria-hidden="true" />
											{roomCode}
										</button>
									{:else}
										<span class="today-entry__room today-entry__room--tba">
											{noRoomNeededLabel(entry.type) ?? 'Room TBA'}
										</span>
									{/if}
									{#if i > 0 && day.entries[i - 1].roomCode && entry.roomCode}
										{@const prev = day.entries[i - 1]}
										<svelte:boundary>
											{#snippet pending()}{/snippet}
											{#snippet failed()}{/snippet}
											{@const from = prev.roomCode ?? ''}
											{@const walk = (await getRoomWalkMinutes([from, entry.roomCode]))[
												`${from}|${entry.roomCode}`
											]}
											{#if walk}
												<p class="today-entry__leave col-span-full m-0 text-[0.75rem]">
													{leaveByNote(prev.endMin, entry.startMin, walk, from)}
												</p>
											{/if}
										</svelte:boundary>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/each}
		{/if}
	</div>
</div>

<style>
	/* padding stays here: Entry.svelte overrides padding-bottom via :global(.today-screen). */
	.today-screen {
		padding: 1rem 1.25rem calc(1rem + env(safe-area-inset-bottom, 0px));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	/* all: unset would override any utility on these elements, so their rules stay whole. */
	.today-back {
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

	.today-back:hover {
		background: var(--theme-accent-soft, hsl(5, 30%, 94%));
	}

	.today-back:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.today-title {
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.today-date {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.today-note {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.today-empty-plan {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.today-empty-plan__title {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.today-empty-plan p {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.today-empty-plan a {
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

	.today-empty-plan a:hover {
		background: var(--theme-accent-fill, hsl(5, 53%, 38%));
	}

	.today-empty-plan a:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 2px;
	}

	.today-day__heading {
		color: var(--theme-text, hsl(0, 0%, 20%));
	}

	.today-day--now .today-day__title {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.today-day__date {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.today-day__empty {
		border: 1px dashed var(--theme-border, hsl(0, 0%, 82%));
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.today-day--weekend .today-day__heading {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.today-day--weekend .today-day__empty {
		background: var(--theme-surface-2, hsl(0, 0%, 95%));
		border-style: solid;
		border-color: var(--theme-border, hsl(0, 0%, 88%));
	}

	.today-entry {
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		background: var(--theme-surface, white);
	}

	.today-entry__time {
		color: var(--theme-text, hsl(0, 0%, 25%));
	}

	.today-entry__course {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.today-entry__type,
	.today-entry__section {
		color: var(--theme-text-2, hsl(0, 0%, 42%));
	}

	.today-entry__course-title {
		color: var(--theme-text-2, hsl(0, 0%, 42%));
	}

	.today-entry__leave {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.today-entry__room {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		justify-self: end;
		min-height: 2rem;
		padding: 0.25rem 0.625rem;
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
		border-radius: 999px;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		font-size: 0.75rem;
		font-weight: 700;
		cursor: pointer;
	}

	.today-entry__room:hover,
	.today-entry__room:focus-visible {
		background: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.today-entry__room:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.today-entry__room--tba {
		border-color: var(--theme-border, hsl(0, 0%, 85%));
		color: var(--theme-text-2, hsl(0, 0%, 45%));
		cursor: default;
	}

	.today-entry__room--tba:hover {
		background: transparent;
	}

	@media (max-width: 48rem) {
		.today-screen {
			padding: 0.75rem 0.75rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
		}
	}
</style>
