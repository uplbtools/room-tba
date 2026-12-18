<script lang="ts">
	import { getRoomCanonicalPath } from '#lib/utils/entity/entity-urls.js';
	import { formatExamDate, formatExamTimeRange } from '#lib/utils/final-exams/final-exams.js';
	import type { FinalExamRow } from '#lib/utils/types.js';

	interface Props {
		exams: FinalExamRow[];
		showRoom?: boolean;
	}

	const { exams, showRoom = false }: Props = $props();
</script>

<div class="flex flex-col gap-2.5">
	{#each exams as exam (exam.id)}
		<article class="final-exam-row rounded-lg px-3 py-2.5">
			<div class="flex min-w-0 flex-col gap-0.5">
				<div class="final-exam-row__course truncate text-[0.875rem] font-bold">
					{exam.courseCode}
					{#if exam.section}
						<span class="final-exam-row__section font-semibold">{exam.section}</span>
					{/if}
				</div>
				{#if exam.courseTitle}
					<div class="final-exam-row__title truncate text-[0.8125rem]">{exam.courseTitle}</div>
				{/if}
				<div class="final-exam-row__when text-[0.8125rem]">
					{formatExamDate(exam.examDate)}, {formatExamTimeRange(exam.startsAt, exam.endsAt)}
				</div>
				{#if showRoom}
					{#if exam.roomId && exam.roomCode}
						<a class="final-exam-row__room" href={getRoomCanonicalPath({ id: exam.roomId })}>
							{exam.roomCode}
						</a>
					{:else}
						<div class="final-exam-row__room final-exam-row__room--tba">Room TBA</div>
					{/if}
				{/if}
			</div>
		</article>
	{/each}
</div>

<style>
	.final-exam-row {
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		background: var(--theme-surface, hsl(0, 0%, 99%));
	}

	.final-exam-row__course {
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.final-exam-row__section {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.final-exam-row__title {
		color: var(--theme-text, hsl(0, 0%, 30%));
	}

	.final-exam-row__when {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.final-exam-row__room {
		all: unset;
		display: inline-block;
		margin-top: 0.125rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.125rem;
	}

	a.final-exam-row__room:hover {
		color: var(--theme-accent-text, #7b1113);
	}

	.final-exam-row__room--tba {
		cursor: default;
		text-decoration: none;
		color: var(--theme-text-2, hsl(0, 0%, 45%));
		font-weight: 500;
	}
</style>
