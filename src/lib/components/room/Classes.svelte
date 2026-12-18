<script lang="ts">
	import {
		classTypeDisplayLabel,
		isNoRoomNeededClassType,
		NO_ASSIGNED_ROOM_LABEL
	} from '#lib/amis/room-scheduled-types.js';
	import { groupClassesByOffering, offeringGroupKey } from '#lib/utils/class-offering-groups.js';
	import type { ClassOfferingGroup } from '#lib/utils/class-offering-groups.js';
	import { describeProbableLocation, type ProbableLocation } from '#lib/utils/probable-location.js';
	import type { ClassMapValue } from '#lib/utils/types.js';
	import { getPlannerStore, getSearchInfo, getToast } from '#lib/utils/context.js';

	interface Props {
		classes: ClassMapValue[];
		currentRoomCode?: string | null;
	}

	const { classes, currentRoomCode = null }: Props = $props();
	const plannerStore = getPlannerStore();
	const searchInfo = getSearchInfo();
	const toastStore = getToast();

	const groups = $derived(
		groupClassesByOffering(classes).sort(
			(a, b) => Number(isNoRoomNeededGroup(a)) - Number(isNoRoomNeededGroup(b))
		)
	);

	function isNoRoomNeededGroup(group: ClassOfferingGroup): boolean {
		return group.sections.every((s) => !s.roomCode && isNoRoomNeededClassType(s.type));
	}

	function openRoom(roomCode: string | null | undefined) {
		if (!roomCode) return;
		searchInfo.updateQuery({
			type: 'result',
			category: 'room',
			value: roomCode
		});
	}

	function formatSchedule(schedule: string[] | null): string {
		if (!schedule?.length) return 'Schedule TBA';
		return schedule.join(', ');
	}

	function showProbableLocation(probable: ProbableLocation) {
		const target = probable.roomCode
			? { category: 'room' as const, value: probable.roomCode }
			: probable.orgName
				? { category: 'organization' as const, value: probable.orgName }
				: probable.buildingName
					? { category: 'building' as const, value: probable.buildingName }
					: null;
		if (!target) return;
		searchInfo.updateQuery({ type: 'result', ...target });
	}

	function planKey(group: ClassOfferingGroup): string | null {
		if (group.key.startsWith('__solo__')) return null;
		return offeringGroupKey(group.courseCode, group.section);
	}

	function togglePlan(group: ClassOfferingGroup) {
		const key = planKey(group);
		if (!key) return;
		if (plannerStore.addedKeys.has(key)) {
			plannerStore.removeOffering(group.courseCode, group.section);
		} else {
			plannerStore.addOffering(group.sections);
			toastStore.show(
				`${group.courseCode} ${group.section} added to ${plannerStore.activePlan?.label ?? 'plan'}`,
				'success'
			);
		}
	}
</script>

<div class="mx-0 my-2 flex flex-col gap-2.5">
	{#each groups as group (group.key)}
		<section
			class="class-offering overflow-hidden rounded-lg"
			class:class-offering--multi={group.sections.length > 1}
			aria-label="{group.courseCode} section {group.section}"
		>
			<header class="class-offering__header px-3 pt-2.5 pb-1.5">
				<div class="flex items-center justify-between gap-2">
					<div class="class-offering__title text-[0.9375rem] font-semibold">{group.courseCode}</div>
					{#if planKey(group)}
						{@const added = plannerStore.addedKeys.has(planKey(group) ?? '')}
						<button
							type="button"
							class="class-offering__plan shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold"
							class:class-offering__plan--added={added}
							onclick={() => togglePlan(group)}
						>
							{added ? 'In plan ✓' : 'Add to plan'}
						</button>
					{/if}
				</div>
				{#if group.courseTitle}
					<div class="class-offering__subtitle mt-0.5 text-[0.8125rem]/[1.35]">
						{group.courseTitle}
					</div>
				{/if}
				<div class="class-offering__section mt-1 text-[0.75rem]">Section {group.section}</div>
			</header>

			<div class="flex flex-col gap-1.5 px-3 pt-2 pb-2.5">
				{#each group.sections as sectionClass (sectionClass.id)}
					{@const showRoomLink =
						sectionClass.roomCode &&
						(!currentRoomCode || sectionClass.roomCode !== currentRoomCode)}
					<article
						class="class-section-row flex items-start justify-between gap-2 rounded-md px-2.5 py-2"
					>
						<div class="min-w-0 flex-1">
							<div class="class-section-row__type text-[0.8125rem] font-semibold">
								{classTypeDisplayLabel(sectionClass.type)}
								{#if showRoomLink && sectionClass.roomCode}
									<span class="class-section-row__room ml-1 font-medium">
										in {sectionClass.roomCode}
									</span>
								{:else if !sectionClass.roomCode && isNoRoomNeededClassType(sectionClass.type)}
									<span class="class-section-row__room ml-1 font-normal italic">
										(no room needed)
									</span>
								{:else if !sectionClass.roomCode}
									<span class="class-section-row__room ml-1 font-normal italic">
										({NO_ASSIGNED_ROOM_LABEL})
									</span>
								{/if}
							</div>
							<div class="class-section-row__schedule mt-0.5 text-[0.75rem]/[1.35]">
								{formatSchedule(sectionClass.schedule)}
							</div>
							{#if !sectionClass.roomCode && sectionClass.probableLocation}
								{@const probable = sectionClass.probableLocation}
								<div
									class="class-section-row__probable mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[0.6875rem]/[1.4]"
								>
									<span>{describeProbableLocation(probable)}</span>
									{#if probable.roomCode || probable.orgName || probable.buildingName}
										<button
											type="button"
											class="class-section-row__probable-pin cursor-pointer border-none px-0 py-0.5 text-[0.6875rem] font-medium underline underline-offset-2"
											aria-label={`Show probable location of ${group.courseCode} ${group.section} on the map`}
											onclick={() => showProbableLocation(probable)}
										>
											Show on map
										</button>
									{/if}
								</div>
							{/if}
						</div>
						{#if showRoomLink && sectionClass.roomCode}
							<button
								type="button"
								class="class-section-row__open shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold"
								onclick={() => openRoom(sectionClass.roomCode)}
							>
								Open room
							</button>
						{/if}
					</article>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.class-offering {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	.class-offering--multi {
		border-color: var(--theme-accent-border, hsl(5, 35%, 82%));
		box-shadow: inset 3px 0 0 hsl(5, 53%, 42%);
	}

	.class-offering__header {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}

	.class-offering__title {
		color: var(--theme-text, #111);
	}

	.class-offering__plan {
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
		background: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.class-offering__plan:hover {
		background: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.class-offering__plan--added {
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		color: white;
	}

	.class-offering__plan--added:hover {
		background: var(--theme-accent-fill, hsl(5, 53%, 26%));
	}

	.class-offering__subtitle {
		color: var(--theme-text-2, #555);
	}

	.class-offering__section {
		color: var(--theme-text-2, #777);
	}

	.class-section-row {
		background: var(--theme-surface, white);
		border: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}

	.class-section-row__type {
		color: var(--theme-text, #222);
	}

	.class-section-row__room {
		color: var(--theme-text-2, #666);
	}

	.class-section-row__schedule {
		color: var(--theme-text-2, #555);
	}

	/* Hedged Room TBA hint (#846) — subdued on purpose; the room link stays the
     primary affordance. */
	.class-section-row__probable {
		color: var(--theme-text-2, #777);
	}

	.class-section-row__probable-pin {
		background: none;
		color: var(--theme-text-2, #777);
	}

	.class-section-row__probable-pin:hover {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.class-section-row__open {
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 82%));
		background: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.class-section-row__open:hover {
		background: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}
</style>
