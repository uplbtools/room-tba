<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Share2 from '@lucide/svelte/icons/share-2';
	import ImageDown from '@lucide/svelte/icons/image-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Copy from '@lucide/svelte/icons/copy';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Users from '@lucide/svelte/icons/users';
	import { fly } from 'svelte/transition';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { fullScreenDismiss, fullScreenReveal } from '#lib/utils/motion.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getFinalExams } from '#lib/functions/final-exams.remote.js';
	import {
		getFriendsStore,
		getPlannerStore,
		getSearchInfo,
		getTermStore,
		getToast
	} from '#lib/utils/context.js';
	import {
		COURSE_CHANGE_DISCLAIMER,
		isNoRoomNeededClassType,
		ROOM_SCHEDULE_SCOPE_NOTE
	} from '#lib/amis/room-scheduled-types.js';
	import { changeOfMatriculationLabel } from '#lib/utils/term/term-calendar.js';
	import { withTermQuery } from '#lib/utils/term/term-url.js';
	import { FINALS_SCOPE_NOTE } from '#lib/utils/final-exams/final-exams.js';
	import { isUnscheduled } from '#lib/utils/planner/conflicts.js';
	import {
		formatMinutesRange,
		formatScheduleShort,
		formatSectionType
	} from '#lib/utils/planner/format.js';
	import { buildPlanIcs } from '#lib/utils/planner/ics.js';
	import { renderPlanToPng } from '#lib/utils/planner/plan-image.js';
	import {
		encodeSharePlan,
		gradesimTakePayload,
		gradesimTakeUrl
	} from '#lib/utils/planner/share-codec.js';
	import FinalExamsList from '#lib/components/room/FinalExamsList.svelte';
	import TermSelector from '#lib/components/TermSelector.svelte';
	import GoogleCalendarIcon from '#lib/components/icons/outline/GoogleCalendarIcon.svelte';
	import AmisInstructor from './AmisInstructor.svelte';
	import PlannerCourseSearch from './PlannerCourseSearch.svelte';
	import PlannerFindSchedule from './PlannerFindSchedule.svelte';
	import PlannerGrid from './PlannerGrid.svelte';
	import type { ClassOfferingGroup } from '#lib/utils/class-offering-groups.js';
	import type { ClassMapValue, FinalExamRow } from '#lib/utils/types.js';
	import { onMount, tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';

	const {
		embedded = false,
		externalProgram = '',
		onOpenGradeSim
	}: {
		embedded?: boolean;
		externalProgram?: string;
		onOpenGradeSim?: (payload: { term: number; codes: string[] }) => void;
	} = $props();

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	const plannerStore = getPlannerStore();
	const friendsStore = getFriendsStore();
	const termGroups = $derived(
		friendsStore.memberships.filter((m) => m.termId === plannerStore.activeTermId)
	);
	const friendsHref = $derived(
		termGroups.length === 1
			? resolve(`map/planner/friends/${termGroups[0].code}`)
			: resolve('map/planner/friends')
	);
	const sharedPlanIds = $derived(
		new Set(termGroups.map((m) => friendsStore.planFor(m)?.id).filter(Boolean))
	);
	const termStore = getTermStore();
	const toastStore = getToast();
	const searchInfo = getSearchInfo();

	let screenEl = $state<HTMLDivElement | null>(null);

	const plan = $derived(plannerStore.activePlan);
	const termId = $derived(plan?.termId ?? null);
	// A string, so a plan write that keeps the same courses does not reload them.
	const courseKey = $derived(
		[...new Set((plan?.sections ?? []).map((s) => s.courseCode))].sort().join('\n')
	);
	const courseClasses = $derived(loadCourseClasses(termId, courseKey));
	const finals = $derived(loadFinals(termId, courseKey));

	async function loadCourseClasses(termId: number | null, courseKey: string) {
		const codes = courseKey ? courseKey.split('\n') : [];
		const results = await Promise.all(
			codes.map((code) =>
				termId == null
					? { code, rows: [] as ClassMapValue[], ok: false }
					: plannerStore.classesByCourseCode(termId, code).then(
							(rows) => ({ code, rows, ok: true }),
							() => ({ code, rows: [] as ClassMapValue[], ok: false })
						)
			)
		);
		const ok = results.filter((r) => r.ok);
		return {
			rows: ok.flatMap((r) => r.rows),
			fetchedCourses: new Set(ok.map((r) => r.code)),
			resolvedCourses: results.map((r) => r.code)
		};
	}

	async function loadFinals(termId: number | null, courseKey: string): Promise<FinalExamRow[]> {
		if (termId == null || !courseKey) return [];
		const results = await Promise.all(
			courseKey
				.split('\n')
				.map((courseCode) => getFinalExams({ termId, courseCode }).catch(() => []))
		);
		return results.flat();
	}

	// Write fresh rooms and times into the saved plan once per open.
	onMount(async () => {
		const { rows, fetchedCourses } = await courseClasses;
		if (fetchedCourses.size > 0) plannerStore.refreshActivePlan(rows, fetchedCourses);
	});
	const offerings = $derived.by(() => {
		const seen = new Map<string, { courseCode: string; section: string; titles: string[] }>();
		for (const s of plan?.sections ?? []) {
			const key = `${s.courseCode}::${s.section}`;
			if (!seen.has(key)) {
				seen.set(key, {
					courseCode: s.courseCode,
					section: s.section,
					titles: []
				});
			}
			if (s.courseTitle) seen.get(key)?.titles.push(s.courseTitle);
		}
		return [...seen.values()];
	});
	// Group a course's components (LEC + its lab/recit) so the list visually
	// links them as one enrollment unit. Excludes stale rows (shown separately).
	const courseGroups = $derived.by(() => {
		const byCourse = new Map<
			string,
			{
				courseCode: string;
				title: string | null;
				sections: NonNullable<typeof plan>['sections'];
			}
		>();
		for (const s of plan?.sections ?? []) {
			if (s.stale) continue;
			let g = byCourse.get(s.courseCode);
			if (!g) {
				g = {
					courseCode: s.courseCode,
					title: s.courseTitle ?? null,
					sections: []
				};
				byCourse.set(s.courseCode, g);
			}
			if (!g.title && s.courseTitle) g.title = s.courseTitle;
			g.sections.push(s);
		}
		for (const g of byCourse.values()) {
			g.sections.sort((a, b) => (a.type === 'LEC' ? 0 : 1) - (b.type === 'LEC' ? 0 : 1));
		}
		return [...byCourse.values()];
	});

	const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const conflictPairs = $derived.by(() => {
		const byPair = new Map<string, { label: string; days: string[]; range: string }>();
		for (const { a, b } of plannerStore.conflicts) {
			const key = `${a.courseCode} ${a.section}|${b.courseCode} ${b.section}`;
			let pair = byPair.get(key);
			if (!pair) {
				pair = {
					label: `${a.courseCode} ${a.section} overlaps ${b.courseCode} ${b.section}`,
					days: [],
					range: formatMinutesRange(Math.max(a.startMin, b.startMin), Math.min(a.endMin, b.endMin))
				};
				byPair.set(key, pair);
			}
			const day = DAY_NAMES[a.dayIndex] ?? '';
			if (!pair.days.includes(day)) pair.days.push(day);
		}
		return [...byPair.values()];
	});

	const unscheduled = $derived(
		(plan?.sections ?? []).filter(
			(s) => !s.stale && isUnscheduled(s) && !isNoRoomNeededClassType(s.type)
		)
	);
	const noRoomNeeded = $derived(
		(plan?.sections ?? []).filter(
			(s) => !s.stale && isUnscheduled(s) && isNoRoomNeededClassType(s.type)
		)
	);
	const staleSections = $derived((plan?.sections ?? []).filter((s) => s.stale));
	function planFinals(finals: FinalExamRow[]) {
		const sectionsByCourse = new Map<string, Set<string>>();
		for (const s of plan?.sections ?? []) {
			if (!sectionsByCourse.has(s.courseCode)) {
				sectionsByCourse.set(s.courseCode, new Set());
			}
			sectionsByCourse.get(s.courseCode)?.add(s.section);
		}
		return finals.filter(
			(exam) =>
				sectionsByCourse.has(exam.courseCode) &&
				(!exam.section || sectionsByCourse.get(exam.courseCode)?.has(exam.section))
		);
	}

	function swapSection(courseCode: string, toSections: ClassMapValue[]) {
		plannerStore.replaceCourse(courseCode, toSections);
	}

	function useSchedule(groups: ClassOfferingGroup[]) {
		for (const group of groups) swapSection(group.courseCode, group.sections);
		toastStore.show('Schedule applied', 'success');
	}

	function close() {
		if (!embedded) {
			goto(resolve('map'));
		} else if (window.parent !== window) {
			window.parent.postMessage({ type: 'ROOM_TBA_PLANNER_CLOSE' }, 'https://amis.uplb.edu.ph');
		} else {
			goto(resolve('map/planner'));
		}
	}

	async function openRoom(roomCode: string) {
		if (!roomCode) return;
		if (embedded) {
			const { rows } = await courseClasses;
			const roomId = rows.find((row) => row.roomCode === roomCode && row.roomId)?.roomId;
			if (roomId) {
				window.open(
					withTermQuery(`/map/rooms/${roomId}`, termStore.activeTermId),
					'_blank',
					'noopener,noreferrer'
				);
			}
			return;
		}
		searchInfo.updateQuery({
			type: 'result',
			category: 'room',
			value: roomCode
		});
		close();
	}

	async function copyShareLink() {
		if (!plan || !hasSchedule) return;
		const url = `${location.origin}/map/planner?plan=${encodeSharePlan(plan)}`;
		try {
			await navigator.clipboard.writeText(url);
			toastStore.show('Share link copied', 'success');
		} catch {
			toastStore.show("Couldn't copy the link", 'error');
		}
	}

	async function downloadIcs() {
		if (!plan || !hasSchedule) return;
		const term = termStore.activeTerm;
		const [{ rows }, exams] = await Promise.all([courseClasses, finals]);
		const ics = buildPlanIcs(plan, term ? { startsOn: term.startsOn, endsOn: term.endsOn } : null, {
			finals: planFinals(exams),
			roomIds: Object.fromEntries(
				[...rows, ...exams].flatMap((row) =>
					row.roomCode && row.roomId ? [[row.roomCode, row.roomId]] : []
				)
			)
		});
		const blob = new Blob([ics], { type: 'text/calendar' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = `${planFileSlug(plan.label)}-${plan.termId}.ics`;
		link.click();
		URL.revokeObjectURL(url);
	}

	let exportingImage = $state(false);

	async function saveAsImage() {
		if (!plan || !hasSchedule || exportingImage) return;
		exportingImage = true;
		try {
			const blob = await renderPlanToPng(plan, {
				termLabel: termStore.activeTerm?.label ?? null
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `${planFileSlug(plan.label)}-${plan.termId}.png`;
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			toastStore.show("Couldn't create the image", 'error');
		} finally {
			exportingImage = false;
		}
	}

	function planFileSlug(label: string): string {
		return (
			label
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-+|-+$/g, '') || 'plan'
		);
	}

	const gradesimUrl = $derived(plan ? gradesimTakeUrl(plan) : null);

	// Share / calendar / image only make sense once something is scheduled; the
	// buttons stay visible but disabled before then so the affordance is known.
	const hasSchedule = $derived((plan?.sections ?? []).some((s) => !s.stale && !isUnscheduled(s)));

	// --- Rename -------------------------------------------------------------
	let renaming = $derived.by(() => {
		void plan?.id;
		return false;
	});
	let renameDraft = $state('');

	function deletePlan(tabPlan: { id: string; label: string; sections: unknown[] }) {
		const count = tabPlan.sections.length;
		if (
			count > 0 &&
			!window.confirm(
				`Delete ${tabPlan.label}? Its ${count} ${count === 1 ? 'class' : 'classes'} will be removed from this device.`
			)
		) {
			return;
		}
		plannerStore.deletePlan(tabPlan.id);
	}

	function onEscape() {
		const el = document.activeElement;
		if (el instanceof HTMLInputElement && screenEl?.contains(el)) {
			if (renaming) {
				renaming = false;
			} else if (el.type === 'search' && el.value) {
				el.value = '';
				el.dispatchEvent(new Event('input', { bubbles: true }));
			} else {
				el.blur();
			}
			return;
		}
		close();
	}

	async function startRename(tabPlan?: { id: string; label: string }) {
		const target = tabPlan ?? plan;
		if (!target) return;
		if (plan?.id !== target.id) {
			plannerStore.selectPlan(target.id);
			// Switching plans clears renaming; wait a tick before enabling it.
			await tick();
		}
		renameDraft = target.label;
		renaming = true;
	}

	function commitRename() {
		if (!plan) return;
		plannerStore.renamePlan(plan.id, renameDraft);
		renaming = false;
	}

	function onRenameKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') commitRename();
		else if (event.key === 'Escape') renaming = false;
	}

	// Focus + select the rename field the moment it appears.
	function autofocus(node: HTMLInputElement) {
		node.focus();
	}

	onMount(async () => {
		await termStore.init();
		plannerStore.init();
		plannerStore.ensurePlanForActiveTerm();
	});

	$effect(() => {
		if (!screenEl) return;
		return trapFocus(screenEl, { onEscape });
	});
</script>

<div
	bind:this={screenEl}
	class="planner-screen pointer-events-auto flex min-h-0 max-w-full min-w-0 flex-auto flex-col self-stretch overflow-x-clip [@media(max-height:30rem)]:overflow-y-auto [@media(max-height:30rem)]:overscroll-contain [@media(max-width:640px)]:overflow-y-auto [@media(max-width:640px)]:overscroll-contain"
	role="dialog"
	aria-modal="true"
	aria-labelledby="planner-screen-title"
	in:fly={fullScreenReveal(reducedMotion.current)}
>
	<header
		class="planner-header flex min-w-0 shrink-0 items-center gap-2 px-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.375rem)] pb-1.5 [@media(max-width:640px)]:flex-wrap [@media(max-width:640px)]:gap-x-1.5 [@media(max-width:640px)]:gap-y-1 [@media(max-width:640px)]:pr-2 [@media(max-width:640px)]:pl-1.5"
	>
		<button
			type="button"
			class="planner-back"
			onclick={close}
			aria-label={embedded ? 'Close planner' : 'Back to map'}
			title={embedded ? 'Close planner' : 'Back to map'}
		>
			<ChevronLeft size={18} aria-hidden="true" />
			<span class="[@media(max-width:640px)]:hidden"
				>{embedded ? 'Close planner' : 'Back to map'}</span
			>
		</button>
		<h1
			class="planner-title m-0 min-w-0 flex-auto overflow-hidden text-[0.9375rem] leading-[1.2] font-bold text-ellipsis whitespace-nowrap [@media(max-width:640px)]:flex-none [@media(max-width:640px)]:text-[1rem]"
			id="planner-screen-title"
		>
			Class Planner
		</h1>
		{#if termStore.terms.length > 0}
			<TermSelector variant="chip" />
		{/if}
		{#if plan}
			<div
				class="flex flex-none flex-wrap gap-2 [@media(max-width:640px)]:flex-[1_0_100%] [@media(max-width:640px)]:gap-1.5 [@media(max-width:640px)]:px-0.5 [@media(max-width:640px)]:pt-0 [@media(max-width:640px)]:pb-0.5"
			>
				<button
					type="button"
					class="planner-action"
					onclick={copyShareLink}
					disabled={!hasSchedule}
					aria-label="Share plan"
					title={hasSchedule ? 'Copy a link that reopens this plan' : 'Add a scheduled class first'}
				>
					<Share2 size={15} aria-hidden="true" />
					<span>Share</span>
				</button>
				<a class="planner-action" href={friendsHref} title="See when your friends are free">
					<Users size={15} aria-hidden="true" />
					<span>Friends</span>
				</a>
				<button
					type="button"
					class="planner-action"
					onclick={downloadIcs}
					disabled={!hasSchedule}
					aria-label="Add to Google Calendar"
					title={hasSchedule
						? 'Downloads an .ics file you can import into Google Calendar, Apple Calendar, or Outlook'
						: 'Add a scheduled class first'}
				>
					<GoogleCalendarIcon size={15} />
					<span class="[@media(max-width:640px)]:hidden">Add to Google Calendar</span>
					<span class="hidden [@media(max-width:640px)]:inline">Calendar</span>
				</button>
				<button
					type="button"
					class="planner-action"
					onclick={saveAsImage}
					disabled={!hasSchedule || exportingImage}
					aria-label="Save image"
					title={hasSchedule ? 'Download the timetable as an image' : 'Add a scheduled class first'}
				>
					<ImageDown size={15} aria-hidden="true" />
					<span class="[@media(max-width:640px)]:hidden">
						{exportingImage ? 'Saving…' : 'Save image'}
					</span>
					<span class="hidden [@media(max-width:640px)]:inline">
						{exportingImage ? 'Saving…' : 'Image'}
					</span>
				</button>
				{#if gradesimUrl}
					<a
						class="planner-action"
						href={gradesimUrl}
						target="_blank"
						rel="external noopener"
						title="Add these courses to this term in your GradeSim plan"
						onclick={(event) => {
							const payload = embedded && onOpenGradeSim && plan ? gradesimTakePayload(plan) : null;
							if (!payload) return;
							event.preventDefault();
							onOpenGradeSim(payload);
						}}
					>
						<GraduationCap size={15} aria-hidden="true" />
						<span class="[@media(max-width:640px)]:hidden">Open in GradeSim</span>
						<span class="hidden [@media(max-width:640px)]:inline">GradeSim</span>
					</a>
				{/if}
			</div>
		{/if}
	</header>

	<details class="planner-notice group/notice shrink-0">
		<summary
			class="planner-disclaimer m-0 flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 text-[0.8125rem]/[1.35] font-semibold after:ml-auto after:size-[0.4rem] after:flex-none after:[transform:rotate(45deg)_translateY(-0.1rem)] after:content-[''] group-open/notice:after:[transform:rotate(-135deg)] [@media(max-width:640px)]:min-h-8 [@media(max-width:640px)]:px-2.5 [@media(max-width:640px)]:py-1"
		>
			<span class="min-w-0 [@media(max-width:640px)]:group-not-open/notice:truncate">
				{COURSE_CHANGE_DISCLAIMER}{changeOfMatriculationLabel(termStore.activeTermId)
					? ` (${changeOfMatriculationLabel(termStore.activeTermId)})`
					: ''}
			</span>
		</summary>
		<p
			class="planner-save-note m-0 px-3 pt-0 pb-2 text-[0.8125rem]/[1.35] [@media(max-width:640px)]:px-2.5"
			role="note"
		>
			Plans save automatically on this device. Use <strong>Share</strong> to copy a link you can
			reopen anywhere or send to someone, or <strong>Friends</strong> to compare schedules with a group.
		</p>
		<p
			class="planner-save-note m-0 px-3 pt-0 pb-2 text-[0.8125rem]/[1.35] [@media(max-width:640px)]:px-2.5"
			role="note"
		>
			<strong>Why a class may be missing from your day's stops.</strong>
			{ROOM_SCHEDULE_SCOPE_NOTE}
		</p>
	</details>

	<div
		class="flex flex-wrap gap-2 px-3 py-2 text-[0.8125rem]"
		data-amis-connect
		data-term={plan?.termId ?? termStore.activeTermId}
	>
		<a
			class="underline underline-offset-[0.15em]"
			href="https://gradesim.uplb.tools"
			target="_blank"
			rel="noopener"
		>
			Install GradeSim to see professors from your AMIS session.
		</a>
		<span>Imported names stay on this device.</span>
	</div>

	<div
		class="planner-tabs flex shrink-0 gap-0.5 overflow-x-auto pt-1 [@media(max-width:640px)]:min-h-11"
		role="tablist"
		aria-label="Plans"
	>
		{#each plannerStore.plansForTerm as tabPlan (tabPlan.id)}
			<div
				class={[
					'planner-tab-item flex w-52 max-w-[13rem] min-w-30 flex-[0_1_13rem] items-stretch rounded-t-lg rounded-b-none',
					tabPlan.id === plan?.id &&
						'relative z-1 -mb-px [@media(max-width:640px)]:w-auto [@media(max-width:640px)]:max-w-none [@media(max-width:640px)]:flex-none'
				]}
				class:planner-tab-item--active={tabPlan.id === plan?.id}
				{@attach (tab) => {
					if (tabPlan.id === plan?.id) {
						tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
					}
				}}
			>
				{#if renaming && tabPlan.id === plan?.id}
					<input
						class="planner-tab planner-tab--rename"
						bind:value={renameDraft}
						onkeydown={onRenameKeydown}
						onblur={commitRename}
						use:autofocus
						aria-label="Rename plan"
						maxlength="40"
					/>
				{:else}
					<button
						type="button"
						role="tab"
						class="planner-tab"
						aria-selected={tabPlan.id === plan?.id}
						onclick={() => plannerStore.selectPlan(tabPlan.id)}
						ondblclick={() => startRename(tabPlan)}
					>
						<span
							class={[
								'block min-w-0 flex-auto truncate',
								tabPlan.id === plan?.id &&
									'[@media(max-width:640px)]:max-w-[9.5rem] [@media(max-width:640px)]:min-w-16'
							]}>{tabPlan.label}</span
						>
						{#if sharedPlanIds.has(tabPlan.id)}
							<Users size={12} class="ml-1.5" aria-label="Shared with friends" />
						{/if}
					</button>
					<div
						class={[
							'flex flex-none items-center gap-[0.05rem] self-center pe-1',
							tabPlan.id !== plan?.id && '[@media(max-width:640px)]:hidden'
						]}
					>
						<button
							type="button"
							class="planner-tab__action"
							onclick={() => startRename(tabPlan)}
							aria-label="Rename {tabPlan.label}"
							title="Rename"
						>
							<Pencil size={12} aria-hidden="true" />
						</button>
						<button
							type="button"
							class="planner-tab__action"
							onclick={() => plannerStore.duplicatePlan(tabPlan.id)}
							aria-label="Duplicate {tabPlan.label}"
							title="Duplicate"
						>
							<Copy size={12} aria-hidden="true" />
						</button>
						<button
							type="button"
							class="planner-tab__action planner-tab__action--danger"
							onclick={() => deletePlan(tabPlan)}
							aria-label="Delete {tabPlan.label}"
							title="Delete plan"
						>
							<Trash2 size={12} aria-hidden="true" />
						</button>
					</div>
				{/if}
			</div>
		{/each}
		<div class="flex flex-none items-center gap-2 self-stretch pl-2 text-[0.8125rem]">
			<button
				type="button"
				class="planner-tab__tool--new"
				onclick={() => plannerStore.createPlan()}
				aria-label="New plan"
			>
				<Plus size={16} aria-hidden="true" />
			</button>
		</div>
	</div>

	<div
		class={[
			'grid min-h-0 min-w-0 flex-auto [align-content:start] gap-3 overflow-y-auto overscroll-contain px-2.5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] [-webkit-overflow-scrolling:touch] [@media(max-height:30rem)]:flex-none [@media(max-height:30rem)]:overflow-y-visible [@media(max-width:48rem)]:grid-cols-[minmax(0,1fr)] [@media(max-width:640px)]:flex-none [@media(max-width:640px)]:overflow-y-visible [@media(max-width:640px)]:pb-[calc(1rem+env(safe-area-inset-bottom,0px))] [@media(min-width:48.0625rem)_and_(max-width:64rem)]:grid-cols-[15rem_minmax(0,1fr)]',
			!plan || plan.sections.length === 0
				? 'grid-cols-[17rem_minmax(auto,80rem)]'
				: 'grid-cols-[17rem_auto_18rem]'
		]}
	>
		<PlannerCourseSearch {externalProgram} />

		<svelte:boundary>
			{#snippet pending()}
				<PlannerGrid
					sections={plan?.sections ?? []}
					conflicts={plannerStore.conflicts}
					alternatives={[]}
					resolvedAlternativeCourses={[]}
					onremove={plannerStore.removeOffering}
					onopenroom={openRoom}
					onswap={swapSection}
				/>
			{/snippet}
			{@const classes = await courseClasses}
			<PlannerGrid
				sections={plan?.sections ?? []}
				conflicts={plannerStore.conflicts}
				alternatives={classes.rows}
				resolvedAlternativeCourses={classes.resolvedCourses}
				onremove={plannerStore.removeOffering}
				onopenroom={openRoom}
				onswap={swapSection}
			/>
		</svelte:boundary>

		{#if plan && plan.sections.length > 0}
			<section
				class="min-w-0 [@media(min-width:48.0625rem)_and_(max-width:64rem)]:col-span-full"
				aria-label="Plan details"
			>
				<h2
					class="planner-side__heading mx-0 mt-3 mb-1.5 text-[0.875rem] font-bold first:mt-0 [@media(max-width:640px)]:text-[0.9375rem]"
				>
					Sections ({offerings.length})
					{#if plannerStore.conflicts.length > 0}
						<span
							class="planner-conflict-badge me-1 ml-auto flex-none self-center rounded-full px-2.5 py-1 text-[0.8125rem] font-bold [@media(max-width:640px)]:py-1.5"
							role="status"
						>
							{conflictPairs.length} conflict{conflictPairs.length === 1 ? '' : 's'}
						</span>
					{:else if plan && plan.sections.length > 0}
						<span
							class="planner-conflict-badge planner-conflict-badge--clear me-1 ml-auto flex-none self-center rounded-full px-2.5 py-1 text-[0.8125rem] font-bold [@media(max-width:640px)]:py-1.5"
							role="status"
						>
							All clear
						</span>
					{/if}
				</h2>
				{#if conflictPairs.length > 0}
					<ul
						class="planner-conflicts mx-0 mt-0 mb-2 list-none rounded-lg px-2.5 py-2 text-[0.8125rem]/[1.4] [@media(max-width:640px)]:text-[0.875rem]"
					>
						{#each conflictPairs as pair (pair.label)}
							<li>
								<strong>{pair.label}</strong>,
								{pair.days.join('/')}
								{pair.range}
							</li>
						{/each}
					</ul>
				{/if}
				<p class="planner-side__hint mx-0 mt-0 mb-2 text-[0.8125rem]/[1.45]" role="note">
					Imported professors stay on this device. Notes you type below sync to your account when
					you're signed in.
				</p>
				<ul class="m-0 flex list-none flex-col gap-1.5 p-0">
					{#each courseGroups as group (group.courseCode)}
						<li
							class="planner-offering flex flex-col items-stretch justify-between gap-1.5 rounded-lg px-2.5 py-2 [@media(max-width:640px)]:p-3"
						>
							<div class="flex items-center justify-between gap-2">
								<div class="flex min-w-0 flex-col">
									<span
										class="planner-offering__course text-[0.875rem] font-bold [@media(max-width:640px)]:text-[0.9375rem]"
									>
										{group.courseCode}
									</span>
									{#if group.title}
										<span
											class="planner-offering__title text-[0.8125rem] leading-[1.3] wrap-anywhere [@media(max-width:640px)]:text-[0.875rem]"
											>{group.title}</span
										>
									{/if}
								</div>
								<button
									type="button"
									class="planner-offering__remove"
									onclick={() =>
										plannerStore.removeOffering(group.courseCode, group.sections[0]?.section ?? '')}
								>
									Remove
								</button>
							</div>
							<ul class="planner-offering__parts m-0 flex list-none flex-col gap-0.5 p-0">
								{#each group.sections as s (s.type + s.section)}
									<li
										class="flex flex-col gap-1 py-1 pr-0 pl-2 text-[0.8125rem] [@media(max-width:640px)]:text-[0.875rem]"
									>
										<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0">
											<span class="planner-offering__part-type min-w-[2.4rem] font-bold">
												{formatSectionType(s.type)}
											</span>
											<span class="planner-offering__part-section">
												{s.section}
											</span>
											<span class="planner-offering__part-time">
												{(s.schedule ?? []).map(formatScheduleShort).join(', ')}{s.roomCode
													? ` in ${s.roomCode}`
													: isNoRoomNeededClassType(s.type)
														? ' (no room needed)'
														: ' (room TBA)'}
											</span>
										</div>
										<AmisInstructor
											term={plan?.termId ?? null}
											course={s.courseCode}
											section={s.section}
											type={s.type}
											initials={s.instructorInitials}
										/>
										<input
											type="text"
											class="planner-offering__part-note m-0 box-border w-full px-0 py-1 text-[0.8125rem] placeholder:italic focus:outline-none [@media(max-width:640px)]:min-h-9 [@media(max-width:640px)]:text-[0.9375rem]"
											placeholder="Professor (e.g. Dr. Santos)"
											aria-label="Professor for {group.courseCode} {s.type} {s.section}"
											value={s.note ?? ''}
											oninput={(e) =>
												plannerStore.updateSectionNote(
													s.courseCode,
													s.section,
													s.type ?? 'Class',
													e.currentTarget.value
												)}
										/>
									</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ul>

				{#if courseGroups.length > 1}
					<svelte:boundary>
						{#snippet pending()}{/snippet}
						{@const classes = await courseClasses}
						<PlannerFindSchedule
							rows={classes.rows}
							courseCodes={courseGroups.map((g) => g.courseCode)}
							onpick={useSchedule}
						/>
					</svelte:boundary>
				{/if}

				{#if unscheduled.length > 0}
					<h2
						class="planner-side__heading mx-0 mt-3 mb-1.5 text-[0.875rem] font-bold first:mt-0 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						Unscheduled (TBA)
					</h2>
					<ul
						class="planner-plain-list m-0 flex list-none flex-col gap-1 p-0 text-[0.875rem] [@media(max-width:640px)]:gap-1.5 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						{#each unscheduled as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				{#if noRoomNeeded.length > 0}
					<h2
						class="planner-side__heading mx-0 mt-3 mb-1.5 text-[0.875rem] font-bold first:mt-0 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						No room needed
					</h2>
					<ul
						class="planner-plain-list m-0 flex list-none flex-col gap-1 p-0 text-[0.875rem] [@media(max-width:640px)]:gap-1.5 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						{#each noRoomNeeded as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				{#if staleSections.length > 0}
					<h2
						class="planner-side__heading mx-0 mt-3 mb-1.5 text-[0.875rem] font-bold first:mt-0 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						Not offered this term
					</h2>
					<ul
						class="planner-plain-list planner-plain-list--stale m-0 flex list-none flex-col gap-1 p-0 text-[0.875rem] [@media(max-width:640px)]:gap-1.5 [@media(max-width:640px)]:text-[0.9375rem]"
					>
						{#each staleSections as s (s.courseCode + s.section + s.type)}
							<li>{s.courseCode} {s.type} {s.section}</li>
						{/each}
					</ul>
				{/if}

				<svelte:boundary>
					{@const exams = planFinals(await finals)}
					{#if exams.length > 0}
						<h2
							class="planner-side__heading mx-0 mt-3 mb-1.5 text-[0.875rem] font-bold first:mt-0 [@media(max-width:640px)]:text-[0.9375rem]"
						>
							Final exams
						</h2>
						<FinalExamsList {exams} showRoom={true} />
						<p
							class="planner-finals-note mx-0 mt-1.5 mb-0 text-[0.75rem] [@media(max-width:640px)]:text-[0.875rem]"
						>
							{FINALS_SCOPE_NOTE}
						</p>
					{/if}
				</svelte:boundary>
			</section>
		{/if}
	</div>
</div>

<style>
	.planner-screen {
		/* Shrinkable (flex 1 1) + min-width 0: the .ui-layer parent is a row flex
       pinned to the viewport, so a shrink-0 child inherits its widest row's
       min-content width and pushes the page sideways on phones. Inner rows
       (tabs, week grid) own their horizontal scrolling; the root never does. */
		background-color: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
	}

	.planner-header {
		border-bottom: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(0, 0%, 58%)));
	}

	/* The chip ships flex: 0 0 auto; let it shrink here (its label already
     ellipsizes) so the header row fits 320-375px without clipping actions. */
	.planner-header :global(.term-filter-chip) {
		flex-shrink: 1;
	}

	.planner-back {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		flex: 0 0 auto;
		align-items: center;
		gap: 0.125rem;
		min-height: 2rem;
		padding: 0.25rem 0.375rem 0.25rem 0.125rem;
		border-radius: 0.5rem;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 600;
		touch-action: manipulation;
	}

	.planner-back:hover,
	.planner-back:focus-visible {
		background-color: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.planner-back:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-title {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.planner-action {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		flex: 0 0 auto;
		padding: 0.375rem 0.625rem;
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 62%));
		border-radius: 999px;
		background: var(--theme-accent-soft, hsl(5, 53%, 97%));
		color: var(--theme-accent-text, hsl(5, 53%, 30%));
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}

	.planner-action:hover:not(:disabled),
	.planner-action:focus-visible:not(:disabled) {
		background: var(--theme-accent-soft, hsl(5, 53%, 92%));
	}

	.planner-action:disabled {
		opacity: 0.55;
		cursor: not-allowed;
		border-color: var(--theme-border, hsl(0, 0%, 85%));
		background: var(--theme-surface, white);
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
	}

	.planner-action:disabled :global(svg) {
		filter: grayscale(1);
	}

	.planner-notice {
		background: var(--theme-amber-soft, hsl(38, 92%, 95%));
		border-bottom: 1px solid var(--theme-amber-border, hsl(38, 70%, 85%));
	}

	.planner-disclaimer {
		color: var(--theme-amber-text, hsl(32, 60%, 30%));
	}

	.planner-disclaimer::-webkit-details-marker {
		display: none;
	}

	.planner-disclaimer::after {
		border-right: 1.5px solid currentColor;
		border-bottom: 1.5px solid currentColor;
	}

	.planner-save-note {
		color: var(--theme-text, hsl(32, 30%, 30%));
	}

	.planner-save-note strong {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.planner-tabs {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 86%));
		background: var(--theme-surface-2, hsl(0, 0%, 94%));
	}

	/* Prefer a fixed tab width; flex-shrink compresses when the row is tight. */
	.planner-tab-item {
		border: 1px solid transparent;
		border-bottom: none;
		background: transparent;
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.planner-tab-item:hover {
		background: var(--theme-surface, hsl(0, 0%, 98%));
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab-item--active {
		border-color: var(--theme-border, hsl(0, 0%, 86%));
		background: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab-item--active:hover {
		background: var(
			--map-chrome-surface,
			var(--theme-surface-translucent, rgba(255, 255, 255, 0.98))
		);
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab {
		all: unset;
		box-sizing: border-box;
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		min-width: 0;
		padding: 0.5rem 0.25rem 0.5rem 0.75rem;
		text-align: left;
		font-size: 0.8125rem;
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}

	.planner-tab:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: -2px;
	}

	.planner-tab__action {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 999px;
		color: inherit;
		cursor: pointer;
	}

	.planner-tab__action:hover,
	.planner-tab__action:focus-visible {
		background: var(--theme-accent-soft, hsl(5, 30%, 90%));
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
	}

	.planner-tab__action--danger:hover,
	.planner-tab__action--danger:focus-visible {
		background: var(--theme-accent-soft, hsl(0, 60%, 92%));
		color: var(--theme-accent-text, hsl(0, 60%, 32%));
	}

	.planner-tab__action:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-tab--rename {
		flex: 1 1 auto;
		min-width: 0;
		width: 100%;
		margin: 0;
		padding: 0.5rem 0.75rem;
		border: none;
		border-radius: 0.5rem 0.5rem 0 0;
		background: var(--theme-surface, white);
		color: var(--theme-text, hsl(0, 0%, 15%));
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		text-align: left;
		box-shadow: inset 0 0 0 1px hsl(5, 53%, 50%);
	}

	.planner-tab-item:has(.planner-tab--rename) {
		border-color: var(--theme-accent-text, hsl(5, 53%, 50%));
		background: var(--theme-surface, white);
	}

	.planner-tab__tool--new {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.25rem;
		border: 1px solid transparent;
		border-radius: 1rem;
		cursor: pointer;
		font: inherit;
		color: inherit;
	}

	.planner-tab__tool--new:hover,
	.planner-tab__tool--new:focus-visible {
		border-color: var(--theme-accent-border, hsl(5, 53%, 55%));
		background: var(--theme-accent-soft, hsl(5, 53%, 97%));
	}

	.planner-tab__tool--new:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.planner-conflict-badge {
		background: var(--theme-accent-soft, hsl(0, 85%, 95%));
		color: var(--theme-accent-text, hsl(0, 85%, 35%));
	}

	.planner-conflict-badge--clear {
		background: var(--theme-green-soft, hsl(140, 60%, 94%));
		color: var(--theme-green-text, hsl(140, 60%, 25%));
	}

	.planner-side__heading {
		color: var(--theme-text, hsl(0, 0%, 25%));
	}

	.planner-conflicts {
		background: var(--theme-accent-soft, hsl(0, 85%, 97%));
		color: var(--theme-accent-text, hsl(0, 70%, 32%));
	}

	.planner-side__hint {
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}

	.planner-offering {
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		background: var(--theme-surface, white);
	}

	/* Rail visually links a course's lecture + its lab/recit as one unit. */
	.planner-offering__parts {
		border-left: 2px solid var(--theme-accent-border, hsl(5, 40%, 82%));
	}

	.planner-offering__part-time {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.planner-offering__part-note {
		background: transparent;
		border: none;
		border-bottom: 1px dashed var(--theme-border, hsl(0, 0%, 75%));
		color: var(--theme-text, hsl(0, 0%, 25%));
		font-family: inherit;
	}

	.planner-offering__part-note::placeholder {
		color: var(--theme-text-muted, hsl(0, 0%, 65%));
	}

	.planner-offering__part-note:focus {
		border-bottom: 1px solid var(--theme-accent-text, hsl(5, 53%, 42%));
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.planner-offering__part-type {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.planner-offering__part-section {
		color: var(--theme-text, hsl(0, 0%, 30%));
	}

	.planner-offering__course {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	/* Show the full course title (its description) - wrap instead of truncate. */
	.planner-offering__title {
		color: var(--theme-text-2, hsl(0, 0%, 40%));
	}

	.planner-offering__remove {
		all: unset;
		box-sizing: border-box;
		flex-shrink: 0;
		padding: 0.25rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--theme-accent-text, hsl(0, 60%, 40%));
		cursor: pointer;
	}

	.planner-offering__remove:hover,
	.planner-offering__remove:focus-visible {
		background: var(--theme-accent-soft, hsl(0, 60%, 96%));
	}

	.planner-plain-list {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.planner-plain-list--stale {
		color: var(--theme-accent-text, hsl(0, 60%, 40%));
	}

	.planner-finals-note {
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
	}

	/* --- Mobile (phones): designed as its own screen, not the desktop clipped.
     One compact header row (icon-only actions), slim tabs, no hint prose -
     the schedule gets the viewport. --- */
	@media (max-width: 640px) {
		.planner-back {
			min-height: 2.5rem;
			padding: 0.25rem;
		}

		.planner-header :global(.term-filter-chip) {
			flex: 1 1 0;
			min-width: 0;
			max-width: max-content;
			margin-left: auto;
		}

		.planner-action {
			flex: 1 1 0;
			min-width: 0;
			min-height: 2.25rem;
			padding: 0.25rem 0.5rem;
			font-size: 0.875rem;
		}

		.planner-tab__action,
		.planner-tab__tool--new {
			width: 2.5rem;
			height: 2.75rem;
		}

		.planner-back {
			min-width: 2.75rem;
			min-height: 2.75rem;
			justify-content: center;
		}

		.planner-offering__remove {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-height: 2.25rem;
			padding: 0.375rem 0.75rem;
			border: 1px solid var(--theme-accent-border, hsl(0, 60%, 80%));
			font-size: 0.875rem;
		}
	}
</style>
