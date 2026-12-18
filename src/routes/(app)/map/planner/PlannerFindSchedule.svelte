<script lang="ts">
	import { getRoomWalkMinutes } from '#lib/functions/directions.remote.js';
	import type { ClassOfferingGroup } from '#lib/utils/class-offering-groups.js';
	import { formatScheduleShort } from '#lib/utils/planner/format.js';
	import { findSchedules, MAX_RESULTS, type FindResult } from '#lib/utils/planner/find-schedule.js';
	import type { ClassMapValue } from '#lib/utils/types.js';

	let {
		rows,
		courseCodes,
		onpick
	}: {
		rows: ClassMapValue[];
		courseCodes: string[];
		onpick: (offerings: ClassOfferingGroup[]) => void;
	} = $props();

	const SHOWN = 10;
	const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	let notBefore = $state('');
	let freeDay = $state('');
	let lunch = $state(false);
	let lunchStart = $state('11:30');
	let lunchEnd = $state('13:00');
	let walk = $state(false);
	let finding = $state(false);
	let result = $state<FindResult | null>(null);

	function minutes(time: string): number | null {
		const [h, m] = time.split(':').map(Number);
		return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
	}

	async function find() {
		finding = true;
		try {
			const start = minutes(lunchStart);
			const end = minutes(lunchEnd);
			const walkTimes = walk
				? await getRoomWalkMinutes([
						...new Set(rows.flatMap((r) => (r.roomCode ? [r.roomCode] : [])))
					])
				: null;
			result = findSchedules(rows, courseCodes, {
				notBefore: minutes(notBefore),
				freeDay: freeDay === 'any' ? 'any' : freeDay === '' ? null : +freeDay,
				lunch: lunch && start !== null && end !== null ? { startMin: start, endMin: end } : null,
				walkMinutes: walkTimes && ((from, to) => walkTimes[`${from}|${to}`] ?? 0)
			});
		} finally {
			finding = false;
		}
	}

	function times(group: ClassOfferingGroup) {
		return [...new Set(group.sections.flatMap((r) => r.schedule ?? []))]
			.map(formatScheduleShort)
			.join(', ');
	}

	function summary(s: { violations: number; gapMinutes: number }) {
		const gap = s.gapMinutes ? `${(s.gapMinutes / 60).toFixed(1)} h of gaps` : 'no gaps';
		return s.violations
			? `Misses ${s.violations} of your filters, ${gap}`
			: `Meets your filters, ${gap}`;
	}
</script>

<details class="find mx-0 mt-0 mb-3 min-w-0 rounded-lg px-2.5 py-2 text-[0.75rem]">
	<summary class="find__summary cursor-pointer text-[0.8125rem] font-bold"
		>Find me a schedule</summary
	>
	<p class="find__hint mx-0 my-1.5 leading-[1.45]">
		Tries every section combination for these {courseCodes.length} courses with no overlap.
	</p>
	<div class="mb-2 flex flex-wrap [align-items:end] gap-2">
		<label class="flex min-w-0 flex-[1_1_7rem] flex-col gap-0.5">
			No class before
			<input type="time" class="box-border min-h-8 min-w-0" bind:value={notBefore} />
		</label>
		<label class="flex min-w-0 flex-[1_1_7rem] flex-col gap-0.5">
			Free weekday
			<select class="box-border min-h-8 min-w-0" bind:value={freeDay}>
				<option value="">None</option>
				<option value="any">Any</option>
				{#each DAYS as day, i (day)}
					<option value={i}>{day}</option>
				{/each}
			</select>
		</label>
	</div>
	<div class="mb-2 flex flex-wrap [align-items:end] gap-2">
		<label class="flex min-h-8 min-w-0 flex-row items-center gap-1.5">
			<input type="checkbox" bind:checked={lunch} />
			Keep lunch free
		</label>
		{#if lunch}
			<input
				type="time"
				class="box-border min-h-8 min-w-0"
				bind:value={lunchStart}
				aria-label="Lunch starts"
			/>
			<span aria-hidden="true">to</span>
			<input
				type="time"
				class="box-border min-h-8 min-w-0"
				bind:value={lunchEnd}
				aria-label="Lunch ends"
			/>
		{/if}
	</div>
	<label class="flex min-h-8 min-w-0 flex-row items-center gap-1.5">
		<input type="checkbox" bind:checked={walk} />
		Leave time to walk between buildings
	</label>
	<button
		type="button"
		class="find__go min-h-8 cursor-pointer rounded-full px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-55"
		onclick={find}
		disabled={finding || rows.length === 0}
	>
		{finding ? 'Finding…' : 'Find schedules'}
	</button>

	{#if result}
		{#if result.missing.length > 0}
			<p class="find__hint mx-0 my-1.5 leading-[1.45]" role="note">
				No sections found for {result.missing.join(', ')}, so they're left out.
			</p>
		{/if}
		{#if result.schedules.length === 0}
			<p class="find__hint mx-0 my-1.5 leading-[1.45]" role="status">
				Every combination has a time overlap.
			</p>
		{:else}
			<p class="find__hint mx-0 my-1.5 leading-[1.45]" role="status">
				{result.capped
					? `Stopped at the first ${MAX_RESULTS} schedules, so there may be more. Add filters to narrow it.`
					: `${result.schedules.length} schedule${result.schedules.length === 1 ? '' : 's'} found.`}
				Showing the best {Math.min(SHOWN, result.schedules.length)}.
			</p>
			<ol class="m-0 flex list-none flex-col gap-2 p-0">
				{#each result.schedules.slice(0, SHOWN) as schedule, i (i)}
					<li class="find__item rounded-lg p-2 wrap-anywhere">
						<ul class="m-0 list-none p-0 leading-normal">
							{#each schedule.offerings as group (group.key)}
								<li>
									<strong>{group.courseCode} {group.section}</strong>
									{times(group)}
								</li>
							{/each}
						</ul>
						<p class="find__meta mx-0 mt-1 mb-1.5 leading-[1.45]">{summary(schedule)}</p>
						<button
							type="button"
							class="find__use min-h-8 cursor-pointer rounded-full px-3 py-1.5"
							onclick={() => onpick(schedule.offerings)}
						>
							Use this schedule
						</button>
					</li>
				{/each}
			</ol>
		{/if}
	{/if}
</details>

<style>
	.find {
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
	}

	.find__summary {
		color: var(--theme-accent-text, hsl(5, 53%, 30%));
	}

	.find__hint,
	.find__meta {
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}

	/* `font` includes font-family, which global.css sets unlayered on `*`. */
	.find input[type='time'],
	.find select {
		font: inherit;
	}

	.find__go,
	.find__use {
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 62%));
		background: var(--theme-accent-soft, hsl(5, 53%, 97%));
		color: var(--theme-accent-text, hsl(5, 53%, 30%));
		font: inherit;
		font-weight: 600;
	}

	.find__item {
		background: var(--theme-surface, hsl(0, 0%, 97%));
	}
</style>
