<script lang="ts">
	import { formatMinutesRange } from '#lib/utils/planner/format.js';
	import {
		CELL_MIN,
		GRID_FROM,
		GRID_TO,
		windowsAt,
		type BestWindow
	} from '#lib/utils/planner/friends.js';
	import type { GroupBlock } from '#lib/utils/planner/group-view.js';

	type Props = {
		counts: number[][];
		total: number;
		mine?: GroupBlock[];
		highlight?: Pick<BestWindow, 'dayIndex' | 'startMin' | 'endMin'> | null;
		onPick?: (dayIndex: number, startMin: number) => void;
	};
	const { counts, total, mine = [], highlight = null, onPick }: Props = $props();

	const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const HOURS = Array.from({ length: (GRID_TO - GRID_FROM) / 60 }, (_, i) => {
		const hour = GRID_FROM / 60 + i;
		return `${hour % 12 || 12}-${(hour + 1) % 12 || 12}`;
	});

	const days = $derived(counts.length);
	const everyone = $derived(total > 0 ? windowsAt(counts, total) : []);
	const step = (free: number) =>
		free === 0 ? 0 : free === total ? 4 : Math.min(3, Math.ceil((free / total) * 3));
	const rowOf = (min: number) => Math.floor((min - GRID_FROM) / CELL_MIN) + 2;
	const rowEnd = (min: number) => Math.ceil((min - GRID_FROM) / CELL_MIN) + 2;
	const label = $derived(
		everyone.length
			? `Everyone is free ${everyone
					.slice(0, 3)
					.map((w) => `${DAYS[w.dayIndex]} ${formatMinutesRange(w.startMin, w.endMin)}`)
					.join(', ')}`
			: 'Week grid, greener where more people are free'
	);
</script>

<div
	class="group-grid grid grid-cols-[2.5rem_repeat(var(--days),minmax(0,1fr))] grid-rows-[2rem_repeat(24,1.125rem)] pt-0 pr-3 pb-0 pl-1 text-[0.6875rem]"
	style:--days={days}
	role="group"
	aria-label={label}
>
	<div class="group-grid__corner"></div>
	{#each DAYS.slice(0, days) as day, d (day)}
		<div
			class="group-grid__day row-[1] grid place-items-center text-[0.75rem] font-semibold"
			style:grid-column={d + 2}
		>
			{day}
		</div>
	{/each}
	{#each HOURS as hour, i (hour)}
		<div
			class="flex [transform:translateY(-0.3em)] justify-end pr-1.5 leading-none tabular-nums"
			style:grid-row="{i * 2 + 2} / span 2"
		>
			{hour}
		</div>
	{/each}
	{#each counts as cells, d (d)}
		{#each cells as free, c (c)}
			<button
				type="button"
				tabindex="-1"
				class="group-grid__cell min-w-0 cursor-pointer p-0"
				aria-label="{DAYS[d]} {formatMinutesRange(
					GRID_FROM + c * CELL_MIN,
					GRID_FROM + (c + 1) * CELL_MIN
				).replace('–', ' to ')}, {free} of {total} free"
				onclick={() => onPick?.(d, GRID_FROM + c * CELL_MIN)}
				data-step={step(free)}
				data-hour={c % 2 === 0}
				style:grid-row={c + 2}
				style:grid-column={d + 2}
			></button>
		{/each}
	{/each}
	{#each everyone as run (`${run.dayIndex}-${run.startMin}`)}
		<div
			class="group-grid__all pointer-events-none flex items-start justify-center rounded-sm pt-0.5 font-semibold outline-offset-[-1.5px]"
			style:grid-column={run.dayIndex + 2}
			style:grid-row="{rowOf(run.startMin)} / {rowEnd(run.endMin)}"
		>
			{#if run.endMin - run.startMin >= 60}All free{/if}
		</div>
	{/each}
	{#each mine as block, i (i)}
		<div
			class="group-grid__mine pointer-events-none mx-[2px] my-px overflow-hidden rounded-sm px-[3px] py-px whitespace-nowrap"
			style:grid-column={block.dayIndex + 2}
			style:grid-row="{rowOf(block.startMin)} / {rowEnd(block.endMin)}"
		>
			{block.courseCode ?? ''}
		</div>
	{/each}
	{#if highlight}
		<div
			class="group-grid__pick pointer-events-none rounded-sm outline-offset-[-2px]"
			style:grid-column={highlight.dayIndex + 2}
			style:grid-row="{rowOf(highlight.startMin)} / {rowEnd(highlight.endMin)}"
		></div>
	{/if}
</div>

<style>
	.group-grid {
		--heat-1: 10%;
		--heat-2: 20%;
		--heat-3: 32%;
		--heat-all: 66%;
		color: var(--color-muted);
	}

	:global(:root[data-theme='dark']) .group-grid {
		--heat-1: 7%;
		--heat-2: 14%;
		--heat-3: 22%;
		--heat-all: 40%;
	}

	.group-grid__day {
		color: var(--color-ink);
	}

	.group-grid__cell {
		border: 0;
		border-left: 1px solid var(--color-border);
	}

	.group-grid__cell[data-hour='true'] {
		border-top: 1px solid var(--color-border);
	}

	.group-grid__cell[data-step='1'] {
		background: color-mix(in srgb, var(--color-ok) var(--heat-1), transparent);
	}

	.group-grid__cell[data-step='2'] {
		background: color-mix(in srgb, var(--color-ok) var(--heat-2), transparent);
	}

	.group-grid__cell[data-step='3'] {
		background: color-mix(in srgb, var(--color-ok) var(--heat-3), transparent);
	}

	.group-grid__cell[data-step='4'] {
		background: color-mix(in srgb, var(--color-ok) var(--heat-all), transparent);
	}

	.group-grid__all {
		outline: 1.5px solid var(--color-ok);
		color: var(--color-ink);
	}

	.group-grid__mine {
		border: 1px solid var(--color-ink);
		color: var(--color-ink);
	}

	.group-grid__pick {
		outline: 2px solid var(--color-ink);
	}
</style>
