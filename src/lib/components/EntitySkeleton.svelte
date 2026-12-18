<script lang="ts">
	// Skeleton placeholders for side-panel content that arrives via fetch.
	// Each variant mirrors the box model of the component it stands in for
	// (borders, padding, row heights, gaps) so the panel doesn't reflow when
	// real data lands. Dimension sources are noted per variant in the styles.
	type Variant = 'rooms' | 'classes' | 'exams' | 'directory' | 'events' | 'detail' | 'room-detail';

	interface Props {
		variant: Variant;
		/** Screen-reader announcement. Pass "" when a visible status line nearby
		 * already announces the load, to avoid a double announcement. */
		label?: string;
		/** Row/card count override. */
		rows?: number;
		/** rooms: real section heading text (e.g. "Rooms in the building"). */
		heading?: string;
	}

	const { variant, label = 'Loading…', rows, heading }: Props = $props();

	const DEFAULT_ROWS: Record<Variant, number> = {
		rooms: 6,
		classes: 3,
		exams: 2,
		directory: 8,
		events: 3,
		detail: 1,
		'room-detail': 2
	};
	const count = $derived(rows ?? DEFAULT_ROWS[variant]);

	// Cycled widths so text bars read as lines of varying length, not stripes.
	const TEXT_WIDTHS = ['42%', '55%', '34%', '61%', '46%', '38%', '52%', '44%'];
	function textWidth(index: number): string {
		return TEXT_WIDTHS[index % TEXT_WIDTHS.length];
	}
</script>

{#snippet classCards(cardCount: number)}
	<div class="mx-0 my-2 flex flex-col gap-2.5">
		{#each { length: cardCount } as _, i (i)}
			<section class="sk-class-card overflow-hidden rounded-lg">
				<header class="sk-class-card__header flex flex-col gap-1.25 px-3 pt-2.5 pb-1.5">
					<span class="sk-bar block h-3.75 w-26 flex-none rounded-sm"></span>
					<span class="sk-bar block h-3.25 flex-none rounded-sm" style:width={textWidth(i + 3)}
					></span>
					<span class="sk-bar block h-3 w-22 flex-none rounded-sm"></span>
				</header>
				<div class="px-3 pt-2 pb-2.5">
					<div
						class="sk-class-section-row flex items-start justify-between gap-2 rounded-md px-2.5 py-2"
					>
						<div class="flex flex-1 flex-col gap-1.25">
							<span class="sk-bar block h-3.25 w-28 flex-none rounded-sm"></span>
							<span class="sk-bar block h-3 w-40 flex-none rounded-sm"></span>
						</div>
						<span class="sk-bar block h-6 w-19 flex-none rounded-full"></span>
					</div>
				</div>
			</section>
		{/each}
	</div>
{/snippet}

<div
	class="flex min-h-0 w-full flex-auto flex-col"
	role={label ? 'status' : undefined}
	aria-label={label || undefined}
	aria-hidden={label ? undefined : true}
>
	<div class="flex min-h-0 w-full flex-auto flex-col" aria-hidden="true">
		{#if variant === 'rooms'}
			<section class="sk-rooms-section flex flex-[1_1_0] flex-col gap-2 pt-2">
				{#if heading}
					<h3 class="sk-section-heading m-0 text-[0.8125rem] font-bold">{heading}</h3>
				{/if}
				<span class="sk-bar block h-7 w-36 flex-none rounded-full"></span>
				<div class="flex flex-col gap-1">
					{#each { length: count } as _, i (i)}
						<div class="sk-room-row box-border flex h-10.5 items-center gap-2 rounded-lg px-3 py-2">
							<span class="sk-bar block h-6 w-6 flex-none rounded-md"></span>
							<span class="sk-bar block h-3.25 flex-none rounded-sm" style:width={textWidth(i)}
							></span>
							<span class="sk-bar ml-auto block h-4.25 w-15 flex-none rounded-sm"></span>
						</div>
					{/each}
				</div>
			</section>
		{:else if variant === 'classes'}
			{@render classCards(count)}
		{:else if variant === 'exams'}
			<div class="flex flex-col gap-2.5">
				{#each { length: count } as _, i (i)}
					<article class="sk-exam-row flex flex-col gap-1.25 rounded-lg px-3 py-2.5">
						<span class="sk-bar block h-3.5 w-32 flex-none rounded-sm"></span>
						<span class="sk-bar block h-3.25 flex-none rounded-sm" style:width={textWidth(i + 1)}
						></span>
						<span class="sk-bar block h-3.25 w-44 flex-none rounded-sm"></span>
					</article>
				{/each}
			</div>
		{:else if variant === 'directory'}
			<ul class="m-0 flex list-none flex-col gap-1 p-0">
				{#each { length: count } as _, i (i)}
					<li
						class="sk-directory-row box-border flex min-h-10.5 items-center gap-1.5 rounded-lg py-1.75 pr-2 pl-2.5"
					>
						<span class="sk-bar block h-3.25 flex-none rounded-sm" style:width={textWidth(i)}
						></span>
						<span class="sk-bar ml-auto block h-3 w-11 flex-none rounded-sm"></span>
						<span class="sk-bar block h-4 w-4 flex-none rounded-sm"></span>
					</li>
				{/each}
			</ul>
		{:else if variant === 'events'}
			<div class="grid gap-[0.65rem]">
				{#each { length: count } as _, i (i)}
					<article
						class="sk-event-card grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-[0.7rem] rounded-[0.95rem] p-[0.55rem] [@media(max-width:425px)]:grid-cols-[3rem_minmax(0,1fr)]"
					>
						<span
							class="sk-bar block h-16 w-16 flex-none rounded-[0.8rem] [@media(max-width:425px)]:h-12 [@media(max-width:425px)]:w-12"
						></span>
						<span class="grid min-w-0 gap-1.25">
							<span class="flex items-center gap-[0.4rem]">
								<span
									class="sk-bar block h-[0.9rem] flex-none rounded-sm"
									style:width={textWidth(i + 2)}
								></span>
								<span class="sk-bar block h-3.75 w-14 flex-none rounded-full"></span>
							</span>
							<span class="sk-bar block h-3 w-[78%] flex-none rounded-sm"></span>
							<span class="sk-bar block h-3 w-[60%] flex-none rounded-sm"></span>
							<span class="sk-bar block h-3 w-16 flex-none rounded-sm"></span>
						</span>
					</article>
				{/each}
			</div>
		{:else if variant === 'room-detail'}
			<div class="flex w-full flex-col gap-2">
				<header class="flex flex-col items-start gap-1.5">
					<span class="sk-bar block h-3 w-28 flex-none rounded-sm"></span>
					<span class="sk-bar block h-4.5 w-36 flex-none rounded-sm"></span>
					<span class="sk-bar block h-4.25 w-22 flex-none rounded-full"></span>
					<span class="sk-bar block h-3.25 w-[60%] flex-none rounded-sm"></span>
					<div class="flex flex-wrap gap-1.5 pt-1">
						<span class="sk-bar block h-7 flex-none rounded-xl" style:width="5.5rem"></span>
						<span class="sk-bar block h-7 flex-none rounded-xl" style:width="5.75rem"></span>
						<span class="sk-bar block h-7 flex-none rounded-xl" style:width="5.25rem"></span>
						<span class="sk-bar block h-7 flex-none rounded-xl" style:width="4.5rem"></span>
					</div>
				</header>
				<div class="sk-detail__directions flex flex-col gap-1.75 pt-2">
					<span class="sk-bar block h-3 w-18 flex-none rounded-sm"></span>
					<span class="sk-bar block h-3.5 w-full flex-none rounded-sm"></span>
					<span class="sk-bar block h-3.5 w-full flex-none rounded-sm" style:width="82%"></span>
					<span class="sk-bar block h-3 w-18 flex-none rounded-sm" style:width="6.5rem"></span>
					<span class="sk-bar block h-3.5 w-full flex-none rounded-sm" style:width="90%"></span>
				</div>
				<section class="sk-room-detail__schedule flex flex-col gap-1.5 pt-2">
					<h3 class="sk-section-heading m-0 text-[0.8125rem] font-bold">Classes in this room</h3>
					<span class="sk-bar block h-7 w-36 flex-none rounded-full"></span>
					<span class="sk-bar block h-3 w-[85%] flex-none rounded-sm"></span>
					{@render classCards(count)}
				</section>
			</div>
		{:else if variant === 'detail'}
			<div class="flex w-full flex-col gap-2.5">
				<div class="flex min-h-[1.40625rem] items-center gap-2">
					<span class="sk-bar block h-4.5 w-[58%] flex-none rounded-sm"></span>
					<span class="sk-bar block h-4.25 w-20 flex-none rounded-sm"></span>
				</div>
				<div class="flex flex-wrap gap-1.5 pt-1">
					<span class="sk-bar block h-7 flex-none rounded-xl" style:width="4.5rem"></span>
					<span class="sk-bar block h-7 flex-none rounded-xl" style:width="5.5rem"></span>
					<span class="sk-bar block h-7 flex-none rounded-xl" style:width="4.75rem"></span>
				</div>
				<div class="sk-detail__directions flex flex-col gap-1.75 pt-2">
					<span class="sk-bar block h-3 w-18 flex-none rounded-sm"></span>
					<span class="sk-bar block h-3.5 w-full flex-none rounded-sm"></span>
					<span class="sk-bar block h-3.5 w-full flex-none rounded-sm" style:width="82%"></span>
				</div>
			</div>
		{/if}
	</div>
</div>

<style>
	.sk-bar {
		background: var(--sk-bar, var(--theme-surface-2, #ececec));
		animation: sk-pulse 1.4s ease-in-out infinite;
	}

	/* ── rooms — mirrors ResultDisplay section + RoomDisplay rows ──────────
     Row box: 0.5rem 0.75rem padding + 1.5rem content + 2×1px border
     = 2.625rem tall, matching .room-data. */
	.sk-rooms-section {
		border-top: 1px solid var(--theme-border, #ececec); /* .entity-list-section */
	}

	.sk-section-heading {
		color: var(--theme-text, #3f3f46);
	}

	.sk-room-row {
		background: var(--theme-surface, white);
		border: 1px solid var(--theme-border, #ececec);
	}

	/* ── classes — mirrors Classes.svelte offering cards ─────────────────── */
	.sk-class-card {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, hsl(0, 0%, 98%));
		--sk-bar: var(--theme-surface-3, #e4e4e7); /* bars sit on the 98% card bg */
	}

	.sk-class-card__header {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}

	.sk-class-section-row {
		background: var(--theme-surface, white);
		border: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}

	/* ── exams — mirrors FinalExamsList rows ─────────────────────────────── */
	.sk-exam-row {
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		background: var(--theme-surface, hsl(0, 0%, 99%));
	}

	/* ── directory — mirrors CampusBrowseList .entity-list-row ───────────── */
	.sk-directory-row {
		background: var(--theme-surface, white);
		border: 1px solid var(--theme-border, #ececec);
	}

	/* ── events — mirrors EventsList cards ───────────────────────────────── */
	.sk-event-card {
		border: 1px solid var(--theme-accent-border, #eee1e1);
	}

	/* ── detail — mirrors the entity header + directions block ───────────── */
	.sk-detail__directions {
		border-top: 1px solid var(--theme-border, #ddd6d6); /* .entity-directions */
	}

	/* ── room-detail — mirrors the full RoomResult browse layout ─────────── */
	.sk-room-detail__schedule {
		border-top: 1px solid var(--theme-border, #ececec); /* .entity-list-section */
	}

	@keyframes sk-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sk-bar {
			animation: none;
		}
	}
</style>
