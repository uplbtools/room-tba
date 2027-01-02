<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import { fetchAllClasses, fetchClassPage } from '@lib/classes-api';
	import { hasLiveClasses } from '@lib/amis/live-classes';
	import { debounce } from 'es-toolkit';
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import {
		groupClassesByOffering,
		offeringGroupKey,
		type ClassOfferingGroup
	} from '@lib/class-offering-groups';
	import { isNoRoomNeededClassType } from '@lib/amis/room-scheduled-types.js';
	import { formatScheduleShort, formatSectionType } from '@lib/planner/format';
	import { plannerStore, termStore, toastStore } from '@lib/store.svelte';
	import { readLocalJson, writeLocalJson } from '@lib/locStorage';
	import { overlaps, sectionBlocks } from '@lib/planner/conflicts';
	import { PLANNER_PROGRAM_KEY } from '@lib/planner/program-courses';
	import {
		CUSTOM_CURRICULUM_KEY,
		PLANNER_CURRICULUM_KEY,
		PLANNER_CUSTOM_SUBJECTS_KEY,
		PLANNER_GENERATED_KEY,
		baseTextCode,
		curriculumChipLabel,
		curriculumChipsFor,
		generatedUnitsFor,
		isRoleToken
	} from '@lib/planner/curriculum';
	import {
		filterCatalogSubjects,
		getCatalogSubjects,
		getCatalogTitle,
		getGradeSimPrograms,
		getProgramGroups,
		loadGradeSimPlannerEngine,
		type CatalogSubject,
		type GradeSimProgramOption,
		type SchedulerGroup
	} from '@lib/planner/gradesim-engine';
	import {
		normalizeCoursePrefix,
		resolveCourseCodes
	} from '@lib/search-suggestions';
	import type { ClassMapValue } from '@lib/types';
	import type { PlannedSection } from '@lib/planner/types';
	import PlannerCreateSchedule from './PlannerCreateSchedule.svelte';
	import AmisInstructor from './AmisInstructor.svelte';

	const { externalProgram = '', liveLoads = 0 }: { externalProgram?: string; liveLoads?: number } = $props();

	const termId = $derived(plannerStore.activePlan?.termId ?? termStore.activeTermId ?? null);

	let searchInput = $state<HTMLInputElement | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);
	let query = $state(
		typeof window !== 'undefined'
			? (new URLSearchParams(window.location.search).get('q')?.trim() ?? '')
			: ''
	);
	let courseCode = $state('');
	let courseRows = $state<ClassMapValue[]>([]);
	let courseLoading = $state(false);
	let browsing = $state(false);
	let nextCursor = $state<string | null>(null);
	let loadingMore = $state(false);
	let browseError = $state(false);
	let sentinelEl = $state<HTMLDivElement | null>(null);
	let activeIndex = $state(-1);
	let pendingEnter = $state(false);
	let pendingMove = $state(0);
	let pendingAutoExpand = $state(false);
	let searchNonce = $state(0);
	let requestSeq = 0;
	const setCourseCode = debounce((value: string) => {
		if (!query.trim() || query.trim() !== value.trim()) return;
		courseCode = normalizeCoursePrefix(value) ?? value.trim();
	}, 250);

	function onSearchInput(value: string) {
		browsing = false;
		query = value;
		const trimmed = value.trim();
		setCourseCode.cancel();
		expanded.clear();
		activeIndex = -1;
		pendingEnter = false;
		pendingMove = 0;
		courseRows = [];
		if (!trimmed) {
			courseCode = '';
			courseLoading = false;
			return;
		}
		courseLoading = true;
		courseCode = '';
		setCourseCode(value);
	}

	function rowsForQuery(code: string, rows: ClassMapValue[]): ClassMapValue[] {
		if (!rows.length) return [];
		const wanted = normalizeCoursePrefix(code) ?? code.trim();
		const rowCodes = [
			...new Set(rows.map((row) => row.courseCode).filter((value): value is string => !!value))
		];
		const matched = resolveCourseCodes(wanted, rowCodes, 200);
		if (!matched.length) return [];
		const allowed = new Set(matched.map((value) => value.trim().toUpperCase()));
		return rows.filter((row) => allowed.has((row.courseCode ?? '').trim().toUpperCase()));
	}

	async function classesByCourseCode(id: number, rawCode: string): Promise<ClassMapValue[]> {
		const wanted = normalizeCoursePrefix(rawCode) ?? rawCode.trim().toUpperCase();
		if (!wanted) return [];
		const page = await fetchAllClasses({ termId: id, courseCodePrefix: wanted });
		return rowsForQuery(wanted, page.rows.filter((row) => row.termId == null || row.termId === id));
	}

	$effect(() => {
		const code = courseCode;
		const t = termId;
		void searchNonce;
		void liveLoads;
		nextCursor = null;
		loadingMore = false;
		browseError = false;
		if (browsing && t != null) {
			courseRows = [];
			courseLoading = true;
			void loadBrowsePage(t, ++requestSeq, null);
			return () => { requestSeq += 1; };
		}
		if (!code || t == null) {
			courseRows = [];
			courseLoading = false;
			return;
		}
		const seq = ++requestSeq;
		let cancelled = false;
		courseLoading = true;
		classesByCourseCode(t, code)
			.then((rows) => {
				if (cancelled || seq !== requestSeq) return;
				courseRows = rows;
				courseLoading = false;
			})
			.catch(() => {
				if (cancelled || seq !== requestSeq) return;
				courseRows = [];
				courseLoading = false;
			});
		return () => {
			cancelled = true;
		};
	});
	const expanded = new SvelteSet<string>();
	const planCourses = $derived([
		...new Set((plannerStore.activePlan?.sections ?? []).map((s) => s.courseCode))
	]);

	let programs = $state<GradeSimProgramOption[]>([]);
	let assetsError = $state('');
	let programCode = $state('');
	let groups = $state<SchedulerGroup[]>([]);
	let curriculumYear = $state('');
	let showAllSubjects = $state(false);
	let curriculumStatus = $state<string | { error: string; offerTermPicker?: boolean }>('');

	function missingSubject(code: string, id: number) {
		const term = termStore.terms.find((item) => item.id === id);
		const label = term?.label ?? `term ${id}`;
		const live = hasLiveClasses(id);
		const error = !live && term?.classCount === 0
			? `No classes have been imported for ${label}. Refresh classes from AMIS.`
			: `${live ? 'AMIS' : 'The class catalog'} lists no ${code} sections for ${label}.`;
		curriculumStatus = { error, offerTermPicker: true };
	}

	// A request for the previous term or AMIS snapshot must not edit the new plan.
	function trackLookup() {
		const id = termId;
		const plan = plannerStore.activePlan?.id;
		const version = liveLoads;
		return () => termId === id && plannerStore.activePlan?.id === plan && liveLoads === version;
	}

	$effect(() => {
		void termId;
		void liveLoads;
		curriculumStatus = '';
	});
	let customSubjects = $state<string[]>([]);
	let customInput = $state('');
	let customAdding = $state(false);
	let createOpen = $state(false);
	let catalogSubjects = $state<CatalogSubject[]>([]);
	let customSuggestOpen = $state(false);
	let customSuggestionIndex = $state(-1);
	let customInputEl = $state<HTMLInputElement | null>(null);
	let customSuggestList = $state<HTMLDivElement | null>(null);

	function loadCatalogSubjects(): CatalogSubject[] {
		try {
			if (typeof getCatalogSubjects === 'function') {
				const list = getCatalogSubjects();
				if (Array.isArray(list) && list.length) return list;
			}
		} catch {
			// Fall back to the global catalog when the helper is unavailable.
		}
		const catalog = (
			globalThis as { UPLB_CATALOG?: Record<string, { title?: unknown }> }
		).UPLB_CATALOG;
		if (!catalog) return [];
		return Object.entries(catalog)
			.map(([code, entry]) => ({
				code: code.trim().replace(/\s+/g, ' ').toUpperCase(),
				title: typeof entry?.title === 'string' ? entry.title.trim() : ''
			}))
			.filter((subject) => subject.code)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	function filterCustomSubjects(list: CatalogSubject[], query: string): CatalogSubject[] {
		try {
			if (typeof filterCatalogSubjects === 'function') {
				return filterCatalogSubjects(list, query, 8);
			}
		} catch {
			// Fall back to prefix matching below.
		}
		const needle = query.trim().replace(/\s+/g, ' ').toUpperCase();
		if (!needle) return [];
		const compact = (value: string) => value.replace(/[^A-Z0-9]/g, '');
		const compactNeedle = compact(needle);
		return list
			.filter(
				(subject) =>
					subject.code.startsWith(needle) ||
					(compactNeedle.length >= 2 && compact(subject.code).includes(compactNeedle)) ||
					subject.title.toUpperCase().includes(needle)
			)
			.slice(0, 8);
	}

	const customSuggestions = $derived(
		customSuggestOpen && customInput.trim() && !customAdding && catalogSubjects.length
			? filterCustomSubjects(catalogSubjects, customInput)
			: []
	);

	function customOptionId(index: number) {
		return `planner-custom-subject-option-${index}`;
	}

	function pickCustomSuggestion(code: string) {
		customInput = code;
		customInputEl?.focus();
		customSuggestOpen = false;
		customSuggestionIndex = -1;
	}

	function moveCustomSuggestion(delta: number) {
		const count = customSuggestions.length;
		if (!count) return;
		const next =
			customSuggestionIndex < 0
				? delta > 0
					? 0
					: count - 1
				: (customSuggestionIndex + delta + count) % count;
		customSuggestionIndex = next;
		const option = customSuggestList?.querySelectorAll<HTMLElement>('[role="option"]')[next];
		if (option?.scrollIntoView) option.scrollIntoView({ block: 'nearest' });
	}

	function onCustomInput(event: Event & { currentTarget: HTMLInputElement }) {
		customInput = event.currentTarget.value;
		customSuggestOpen = Boolean(customInput.trim());
		customSuggestionIndex = -1;
	}

	function handleCustomKeydown(event: KeyboardEvent) {
		if (event.isComposing) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!customInput.trim() || !customSuggestions.length) return;
			event.preventDefault();
			if (!customSuggestOpen) customSuggestOpen = true;
			moveCustomSuggestion(event.key === 'ArrowDown' ? 1 : -1);
			return;
		}
		if (event.key === 'Enter') {
			if (customSuggestions.length && customSuggestionIndex >= 0) {
				const picked = customSuggestions[customSuggestionIndex];
				if (picked) {
					event.preventDefault();
					pickCustomSuggestion(picked.code);
					return;
				}
			}
			if (!customInput.trim()) return;
			event.preventDefault();
			void addCustomSubject();
			return;
		}
		if (event.key === 'Escape' && customSuggestOpen) {
			event.preventDefault();
			customSuggestOpen = false;
			customSuggestionIndex = -1;
			return;
		}
		if (event.key === 'Tab') {
			customSuggestOpen = false;
			customSuggestionIndex = -1;
		}
	}

	$effect(() => {
		if (!customInput.trim()) {
			customSuggestOpen = false;
			customSuggestionIndex = -1;
		}
	});

	type GeneratedPreview = { termId: number; label: string; sections: PlannedSection[] };
	let generated = $state<GeneratedPreview | null>(null);
	let loadedTermId: number | null | undefined;

	const isCustom = $derived(curriculumYear === CUSTOM_CURRICULUM_KEY);
	const chips = $derived(curriculumChipsFor(groups, curriculumYear, showAllSubjects));
	const generatedUnits = $derived(generated ? generatedUnitsFor(generated.sections) : []);
	const generatedSubjectCodes = $derived([
		...new Set(generatedUnits.map((unit) => unit.courseCode))
	]);
	const showingGeneratedEditor = $derived(
		Boolean(
			!isCustom && generated && generated.termId === termId && generatedSubjectCodes.length > 0
		)
	);
	const editorVisible = $derived(isCustom || showingGeneratedEditor);
	const editorSubjects = $derived(
		isCustom ? customSubjects : showingGeneratedEditor ? generatedSubjectCodes : []
	);
	const canCreate = $derived(
		isCustom
			? customSubjects.length > 0
			: Boolean(programCode && groups.some((g) => g.key === curriculumYear))
	);
	const canShowAll = $derived(!isCustom && groups.length > 0);
	const scopeLabel = $derived.by(() => {
		if (isCustom) {
			const count = customSubjects.length;
			return `Your own schedule (${count} subject${count === 1 ? '' : 's'})`;
		}
		const program = programs.find((item) => item.code === programCode);
		const group = groups.find((item) => item.key === curriculumYear);
		return [program?.name || programCode, group?.label].filter(Boolean).join(' — ');
	});

	function readCustomForTerm(id: number | null): string[] {
		if (id == null) return [];
		const all = readLocalJson<Record<string, string[]>>(PLANNER_CUSTOM_SUBJECTS_KEY, {});
		const list = all[String(id)];
		if (!Array.isArray(list)) return [];
		return [...new Set(list.map(baseTextCode).filter(Boolean))].slice(0, 24);
	}

	function saveCustomSubjects() {
		if (termId == null) return;
		const all = readLocalJson<Record<string, string[]>>(PLANNER_CUSTOM_SUBJECTS_KEY, {});
		const list = [...new Set(customSubjects.map(baseTextCode).filter(Boolean))].slice(0, 24);
		if (list.length) all[String(termId)] = list;
		else delete all[String(termId)];
		writeLocalJson(PLANNER_CUSTOM_SUBJECTS_KEY, all);
	}

	function loadGeneratedForTerm(id: number | null) {
		if (id == null) {
			generated = null;
			return;
		}
		const saved = readLocalJson<GeneratedPreview | null>(PLANNER_GENERATED_KEY, null);
		generated =
			saved && saved.termId === id && Array.isArray(saved.sections)
				? {
						termId: saved.termId,
						label: String(saved.label || ''),
						sections: saved.sections
					}
				: null;
	}

	function saveGenerated() {
		if (generated) writeLocalJson(PLANNER_GENERATED_KEY, generated);
	}

	function clearGenerated() {
		generated = null;
		try {
			globalThis.localStorage?.removeItem(PLANNER_GENERATED_KEY);
		} catch {
			// localStorage may be unavailable.
		}
	}

	$effect(() => {
		const id = termId;
		if (id === loadedTermId) return;
		loadedTermId = id;
		if (id == null) {
			customSubjects = [];
			generated = null;
			return;
		}
		customSubjects = readCustomForTerm(id);
		loadGeneratedForTerm(id);
	});

	onMount(() => {
		let disposed = false;
		const params = new URLSearchParams(location.search);
		const linkedCourse = params.get('course');
		const initialQuery = params.get('q')?.trim();
		if (linkedCourse?.trim()) {
			searchCourse(linkedCourse);
			pendingAutoExpand = true;
		} else if (initialQuery) {
			searchCourse(initialQuery);
		}
		void (async () => {
			try {
				await loadGradeSimPlannerEngine();
				if (disposed) return;
				programs = getGradeSimPrograms();
				catalogSubjects = loadCatalogSubjects();
			} catch (error) {
				if (disposed) return;
				assetsError =
					error instanceof Error ? error.message : 'Could not load programs and curricula.';
			}
			const initial = (externalProgram || readLocalJson<string>(PLANNER_PROGRAM_KEY, ''))
				.trim()
				.toUpperCase();
			if (initial) {
				applyProgram(initial, { restore: true });
			} else {
				const savedYear = readLocalJson<string>(PLANNER_CURRICULUM_KEY, '');
				if (savedYear === CUSTOM_CURRICULUM_KEY) curriculumYear = CUSTOM_CURRICULUM_KEY;
			}
		})();
		return () => {
			disposed = true;
		};
	});

	function applyProgram(code: string, { restore = false } = {}) {
		const next = code.trim().toUpperCase();
		programCode = next;
		writeLocalJson(PLANNER_PROGRAM_KEY, next);
		showAllSubjects = false;
		if (!next) {
			groups = [];
			curriculumYear = '';
			writeLocalJson(PLANNER_CURRICULUM_KEY, '');
			return;
		}
		groups = getProgramGroups(next);
		if (restore) {
			const saved = readLocalJson<string>(PLANNER_CURRICULUM_KEY, '');
			if (saved === CUSTOM_CURRICULUM_KEY) curriculumYear = CUSTOM_CURRICULUM_KEY;
			else
				curriculumYear = groups.some((group) => group.key === saved)
					? saved
					: (groups[0]?.key ?? '');
		} else {
			curriculumYear = groups[0]?.key ?? '';
		}
		writeLocalJson(PLANNER_CURRICULUM_KEY, curriculumYear);
	}

	function pickProgram(code: string) {
		const next = code.trim().toUpperCase();
		if (next === programCode && groups.length) return;
		clearGenerated();
		curriculumStatus = '';
		applyProgram(next);
	}

	function pickCurriculum(value: string) {
		curriculumYear = value;
		showAllSubjects = false;
		clearGenerated();
		writeLocalJson(PLANNER_CURRICULUM_KEY, value);
		curriculumStatus =
			value === CUSTOM_CURRICULUM_KEY || !value
				? ''
				: 'Curriculum changed. Press Create a Schedule.';
	}

	function toggleAllSubjects() {
		if (!canShowAll) return;
		showAllSubjects = !showAllSubjects;
	}

	function browseAllCourses() {
		const open = !browsing;
		onSearchInput('');
		browsing = open;
		searchInput?.focus();
	}

	// Browse the selected term in pages. Typing a code still loads all of
	// its sections, even when one course spans multiple pages.
	async function loadBrowsePage(id: number, seq: number, cursor: string | null) {
		loadingMore = true;
		browseError = false;
		try {
			const page = await fetchClassPage({ termId: id, limit: 100, cursor });
			if (seq !== requestSeq) return;
			const rows = page.rows.filter((row) => row.termId == null || row.termId === id);
			courseRows = cursor ? [...courseRows, ...rows] : rows;
			nextCursor = page.hasMore && page.nextCursor !== cursor ? page.nextCursor : null;
		} catch {
			if (seq === requestSeq) browseError = true;
		} finally {
			if (seq === requestSeq) {
				courseLoading = false;
				loadingMore = false;
			}
		}
	}

	function loadMore() {
		if (!browsing || termId == null || loadingMore || (!nextCursor && !browseError)) return;
		void loadBrowsePage(termId, requestSeq, nextCursor);
	}

	$effect(() => {
		const el = sentinelEl;
		if (!el || !nextCursor || browseError || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) loadMore();
		}, { rootMargin: '300px' });
		observer.observe(el);
		return () => observer.disconnect();
	});

	function enterCustomFromGeneration(nextSubjects: string[], status: string) {
		customSubjects = [...new Set(nextSubjects.map(baseTextCode).filter(Boolean))].slice(0, 24);
		saveCustomSubjects();
		curriculumYear = CUSTOM_CURRICULUM_KEY;
		writeLocalJson(PLANNER_CURRICULUM_KEY, CUSTOM_CURRICULUM_KEY);
		clearGenerated();
		curriculumStatus = status;
	}

	async function addCustomSubject() {
		if (customAdding) return;
		const typed = normalizeCoursePrefix(customInput) ?? baseTextCode(customInput);
		if (!typed) return;
		const initial = baseTextCode(typed);
		const current = editorVisible ? editorSubjects : customSubjects;
		if (current.includes(initial)) {
			curriculumStatus = `${initial} is already in your ${isCustom ? 'custom schedule' : 'schedule'}.`;
			return;
		}
		if (current.length >= 24) {
			curriculumStatus = 'Custom schedules are limited to 24 subjects.';
			return;
		}
		if (termId == null) {
			curriculumStatus = 'Choose a term first.';
			return;
		}
		customAdding = true;
		const currentLookup = trackLookup();
		try {
			const rows = await classesByCourseCode(termId, typed);
			if (!currentLookup()) return;
			// Prefixes and typos are useful suggestions, never a substitute for the requested course.
			const code = initial;
			if (!rows.some((row) => baseTextCode(row.courseCode) === code)) {
				missingSubject(code, termId);
				return;
			}
			const latest = editorVisible ? editorSubjects : customSubjects;
			if (latest.includes(code)) {
				curriculumStatus = `${code} is already in your ${isCustom ? 'custom schedule' : 'schedule'}.`;
				return;
			}
			if (showingGeneratedEditor) {
				enterCustomFromGeneration(
					[...generatedSubjectCodes, code],
					`Added ${code}. Switched to your own schedule.`
				);
			} else {
				customSubjects = [...customSubjects, code];
				saveCustomSubjects();
				clearGenerated();
				curriculumStatus = `Added ${code}. Input ${customSubjects.length + 1} is ready.`;
			}
			customInput = '';
			customSuggestOpen = false;
			customSuggestionIndex = -1;
		} catch {
			if (currentLookup()) curriculumStatus = { error: `Could not load ${initial}. Try again.` };
		} finally {
			customAdding = false;
		}
	}

	function removeEditorSubject(index: number) {
		const code = editorSubjects[index];
		if (!code) return;
		if (showingGeneratedEditor) {
			const remaining = generatedSubjectCodes.filter((_, i) => i !== index);
			plannerStore.removeCourse(code);
			enterCustomFromGeneration(remaining, `Removed ${code}. Switched to your own schedule.`);
			return;
		}
		const [removed] = customSubjects.splice(index, 1);
		customSubjects = [...customSubjects];
		saveCustomSubjects();
		clearGenerated();
		curriculumStatus = removed ? `Removed ${removed}.` : '';
	}

	function clearEditorSubjects() {
		if (showingGeneratedEditor) {
			plannerStore.batch(() => {
				for (const code of generatedSubjectCodes) plannerStore.removeCourse(code);
			});
			customInput = '';
			enterCustomFromGeneration([], 'Generated schedule cleared. Switched to your own schedule.');
			return;
		}
		customSubjects = [];
		customInput = '';
		saveCustomSubjects();
		clearGenerated();
		curriculumStatus = 'Custom schedule cleared.';
	}

	function rowAsSection(row: ClassMapValue): PlannedSection {
		return {
			courseCode: row.courseCode ?? '',
			section: row.section ?? '',
			type: row.type ?? '',
			schedule: row.schedule ?? [],
			roomCode: row.roomCode,
			courseTitle: row.courseTitle
		};
	}

	async function addSubjectToPlan(code: string) {
		const courseCode = baseTextCode(code);
		if (!courseCode) return;
		if (isRoleToken(courseCode)) {
			curriculumStatus = 'Use Create a Schedule to pick GE, FE and MAJ electives.';
			return;
		}
		if (termId == null) {
			curriculumStatus = 'Choose a term first.';
			return;
		}
		const currentLookup = trackLookup();
		try {
			const rows = await classesByCourseCode(termId, courseCode);
			if (!currentLookup()) return;
			const exact = rows.filter((row) => baseTextCode(row.courseCode ?? '') === courseCode);
			if (!exact.length) {
				missingSubject(courseCode, termId);
				return;
			}
			const offerings = groupClassesByOffering(exact);
			const busy = (plannerStore.activePlan?.sections ?? [])
				.filter((section) => section.courseCode !== courseCode)
				.flatMap((section) => sectionBlocks(section));
			const fitting = offerings.filter((offering) => {
				const blocks = offering.sections.flatMap((row) => sectionBlocks(rowAsSection(row)));
				return (
					blocks.length === 0 ||
					!blocks.some((block) => busy.some((other) => overlaps(block, other)))
				);
			});
			const pool = fitting.length ? fitting : offerings;
			const chosen = pool[Math.floor(Math.random() * pool.length)];
			if (!chosen) {
				curriculumStatus = { error: `The ${courseCode} section details are incomplete. Refresh classes from AMIS.` };
				return;
			}
			const applied = plannerStore.replaceCourse(courseCode, chosen.sections);
			if (applied === false) {
				curriculumStatus = HK_LIMIT_MESSAGE;
				return;
			}
			curriculumStatus = `Added ${courseCode} ${chosen.section}.`;
			toastStore.show(`Added ${courseCode}`, 'success');
		} catch {
			if (currentLookup()) curriculumStatus = { error: `Could not load ${courseCode}. Try again.` };
		}
	}

	function handleGenerated(payload: { label: string; sections: PlannedSection[] }) {
		if (termId == null) return;
		generated = { termId, label: payload.label, sections: payload.sections };
		saveGenerated();
		curriculumStatus = '';
	}

	function searchCourse(code: string) {
		browsing = false;
		setCourseCode.cancel();
		query = code;
		courseCode = normalizeCoursePrefix(code) ?? code.trim();
		courseRows = [];
		courseLoading = true;
		expanded.clear();
		activeIndex = -1;
		pendingEnter = false;
		pendingMove = 0;
		searchNonce += 1;
	}

	type CourseGroup = {
		/** Stable list/expand key: courseCode + title. */
		key: string;
		courseCode: string;
		title: string | null;
		offerings: ClassOfferingGroup[];
	};

	/** Bucket by code + title so shared codes with different titles (e.g. HK 12) split. */
	function courseGroupKey(courseCode: string, title: string | null | undefined): string {
		return `${courseCode}::${title ?? ''}`;
	}

	function groupCourses(rows: ClassMapValue[]): CourseGroup[] {
		const byCourse = new Map<string, CourseGroup>();
		for (const offering of groupClassesByOffering(rows)) {
			if (offering.key.startsWith('__solo__')) continue;
			const key = courseGroupKey(offering.courseCode, offering.courseTitle);
			let course = byCourse.get(key);
			if (!course) {
				course = {
					key,
					courseCode: offering.courseCode,
					title: offering.courseTitle,
					offerings: []
				};
				byCourse.set(key, course);
			}
			if (!course.title && offering.courseTitle) {
				course.title = offering.courseTitle;
			}
			course.offerings.push(offering);
		}
		return [...byCourse.values()].sort((a, b) => {
			const byCode = a.courseCode.localeCompare(b.courseCode);
			if (byCode !== 0) return byCode;
			return (a.title ?? '').localeCompare(b.title ?? '');
		});
	}

	function selectedCount(course: CourseGroup): number {
		return course.offerings.filter((o) =>
			plannerStore.addedKeys.has(offeringGroupKey(o.courseCode, o.section) ?? '')
		).length;
	}

	const courseGroups = $derived(groupCourses(browsing ? courseRows : rowsForQuery(courseCode, courseRows)));

	function moveActive(delta: number) {
		const count = courseGroups.length;
		if (count === 0) {
			pendingMove = delta;
			return;
		}
		const next =
			activeIndex < 0
				? delta > 0
					? 0
					: count - 1
				: Math.max(0, Math.min(count - 1, activeIndex + delta));
		activeIndex = next;
		const header = listEl?.querySelectorAll<HTMLButtonElement>('.course-item__header')[next];
		if (header && typeof header.scrollIntoView === 'function') {
			header.scrollIntoView({ block: 'nearest' });
		}
	}

	function applyActiveEnter() {
		if (!courseGroups.length) return;
		const index = activeIndex >= 0 && activeIndex < courseGroups.length ? activeIndex : 0;
		activeIndex = index;
		const course = courseGroups[index];
		if (course) expanded.add(course.key);
	}

	function handleSearchKeydown(event: KeyboardEvent) {
		if (event.isComposing) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!query.trim()) return;
			event.preventDefault();
			moveActive(event.key === 'ArrowDown' ? 1 : -1);
			return;
		}
		if (event.key === 'Enter') {
			if (!query.trim()) return;
			event.preventDefault();
			if (courseLoading) {
				pendingEnter = true;
				return;
			}
			applyActiveEnter();
			return;
		}
		if (event.key === 'Escape' && query.trim()) {
			activeIndex = -1;
			pendingEnter = false;
		}
	}

	$effect(() => {
		if (!pendingEnter) return;
		if (courseLoading || !courseCode || !query.trim()) return;
		pendingEnter = false;
		applyActiveEnter();
	});

	$effect(() => {
		if (!pendingMove || courseLoading || !courseGroups.length) return;
		const delta = pendingMove;
		pendingMove = 0;
		moveActive(delta);
	});

	$effect(() => {
		if (!pendingAutoExpand || courseLoading || !courseGroups.length) return;
		pendingAutoExpand = false;
		activeIndex = 0;
		const course = courseGroups[0];
		if (course) expanded.add(course.key);
	});

	function toggleExpanded(key: string) {
		if (expanded.has(key)) expanded.delete(key);
		else expanded.add(key);
	}

	const MAX_HK_SUBJECTS = 2;
	const HK_LIMIT_MESSAGE = 'You can add at most 2 HK subjects per plan.';

	function hkEntryKey(courseCode: string | null | undefined, section: string | null | undefined) {
		return `${String(courseCode ?? '').trim().replace(/\s+/g, ' ').toUpperCase()}::${String(
			section ?? ''
		)
			.trim()
			.toUpperCase()}`;
	}

	function isHkCourse(courseCode: string | null | undefined) {
		return /^HK(?:\s|$)/i.test(String(courseCode ?? '').trim());
	}

	function hkLimitBlocks(offering: ClassOfferingGroup): boolean {
		if (!isHkCourse(offering.courseCode)) return false;
		const sections = plannerStore.activePlan?.sections ?? [];
		const keys = new Set(
			sections
				.filter((section) => isHkCourse(section.courseCode))
				.map((section) => hkEntryKey(section.courseCode, section.section))
		);
		if (keys.size < MAX_HK_SUBJECTS) return false;
		if (keys.has(hkEntryKey(offering.courseCode, offering.section))) return false;
		const title = offering.courseTitle?.trim().replace(/\s+/g, ' ').toLowerCase();
		return !(
			title &&
			sections.some(
				(section) =>
					isHkCourse(section.courseCode) &&
					section.courseTitle?.trim().replace(/\s+/g, ' ').toLowerCase() === title
			)
		);
	}

	function togglePlan(offering: ClassOfferingGroup) {
		const key = offeringGroupKey(offering.courseCode, offering.section);
		if (!key) return;
		if (plannerStore.addedKeys.has(key)) {
			plannerStore.removeSections(offering.sections);
		} else {
			// One section per course: picking a different section of a course you've
			// already added swaps it in rather than stacking multiple labs (#13).
			const added = plannerStore.replaceCourse(offering.courseCode, offering.sections);
			if (added === false) {
				toastStore.show(HK_LIMIT_MESSAGE, 'info');
				return;
			}
			toastStore.show(`Added ${offering.courseCode} ${offering.section}`, 'success');
		}
	}

	/** One line per component: "Lec WF 4–5 PM • EAA LH". */
	function offeringParts(offering: ClassOfferingGroup): string[] {
		return offering.sections.map((s) => {
			const type = formatSectionType(s.type);
			if (!s.roomCode && isNoRoomNeededClassType(s.type)) return `${type}, no room needed`;
			const sched = s.schedule?.length ? s.schedule.map(formatScheduleShort).join(', ') : 'TBA';
			const guess = s.probableLocation?.roomCode;
			const room = s.roomCode
				? ` • ${s.roomCode}`
				: guess
					? `, room TBA (maybe ${guess})`
					: ', room TBA';
			return `${type} ${sched}${room}`;
		});
	}

	/** Drop shared HK 12 base name + parens; leave the activity (e.g. Badminton). */
	function stripHk12Title(title: string | null | undefined): string {
		if (!title) return '';
		return title
			.replace(/Human Kinetics Activities/gi, '')
			.replace(/[()]/g, '')
			.replace(/\s+/g, ' ')
			.trim();
	}
</script>

<aside class="course-search" aria-label="Search courses">
	<label class="course-search__box">
		<Search size={14} aria-hidden="true" />
		<input
			id="planner-course-search"
			bind:this={searchInput}
			type="search"
			placeholder="Search courses (e.g. CMSC 12)"
			autocomplete="off"
			spellcheck="false"
			aria-controls="planner-course-results"
			bind:value={query}
			oninput={(event) => onSearchInput(event.currentTarget.value)}
			onkeydown={handleSearchKeydown}
		/>
	</label>

	<div class="curriculum-bar" data-gradesim-curriculum="true">
		<div class="curriculum-row">
			<span class="curriculum-label">Your program</span>
			<select
				class="curriculum-select"
				aria-label="Your program"
				value={programCode}
				onchange={(event) => pickProgram(event.currentTarget.value)}
			>
				<option value="">Pick a Program</option>
				{#each programs as program (program.code)}
					<option value={program.code}>{program.name}</option>
				{/each}
			</select>
		</div>

		<div class="curriculum-row">
			<span class="curriculum-label">Curriculum</span>
			<select
				class="curriculum-select"
				class:curriculum-select--custom={isCustom}
				aria-label="Curriculum year and semester"
				value={curriculumYear}
				onchange={(event) => pickCurriculum(event.currentTarget.value)}
			>
				<option value="">Choose year and semester</option>
				<option
					value={CUSTOM_CURRICULUM_KEY}
					style="color: #1d4ed8; font-weight: 800; background: #eff6ff;"
				>
					Add your own schedule
				</option>
				{#each groups as group (group.key)}
					<option value={group.key}>{group.label}</option>
				{/each}
			</select>
		</div>

		<button
			type="button"
			class="curriculum-btn curriculum-btn--create"
			onclick={() => {
				if (canCreate) createOpen = true;
			}}
			disabled={!canCreate}
		>
			Create a Schedule
		</button>

		<button type="button" class="curriculum-btn" onclick={toggleAllSubjects} disabled={!canShowAll}>
			{showAllSubjects ? 'Show Year Subjects' : 'Display All Subjects'}
		</button>

		<button type="button" class="curriculum-btn curriculum-btn--browse" onclick={browseAllCourses}>
			{browsing ? 'Back to search' : 'Browse all courses'}
		</button>

		{#if assetsError}
			<p class="curriculum-status curriculum-status--error" role="status">{assetsError}</p>
		{/if}

		{#if editorVisible}
			<div class="curriculum-custom" data-gradesim-custom="true">
				<div class="curriculum-custom__head">
					<span>{isCustom ? 'Add your own schedule' : 'Generated schedule'}</span>
					<span class="curriculum-custom__count">
						{editorSubjects.length} subject{editorSubjects.length === 1 ? '' : 's'}
					</span>
					<button
						type="button"
						class="curriculum-custom__clear"
						onclick={clearEditorSubjects}
						disabled={editorSubjects.length === 0}
					>
						Clear
					</button>
				</div>
				<div class="curriculum-custom__addrow">
					<div class="curriculum-custom__addbox">
						<input
							bind:this={customInputEl}
							type="search"
							placeholder={`Add subject ${editorSubjects.length + 1} — e.g. CMSC 100`}
							value={customInput}
							disabled={customAdding}
							role="combobox"
							aria-autocomplete="list"
							aria-expanded={customSuggestOpen && customSuggestions.length > 0}
							aria-controls="planner-custom-subject-suggestions"
							aria-activedescendant={customSuggestionIndex >= 0
								? customOptionId(customSuggestionIndex)
								: undefined}
							oninput={onCustomInput}
							onfocus={() => {
								if (customInput.trim() && catalogSubjects.length) customSuggestOpen = true;
							}}
							onkeydown={handleCustomKeydown}
						/>
						{#if customSuggestOpen && customSuggestions.length > 0}
							<div
								id="planner-custom-subject-suggestions"
								class="curriculum-custom__suggestions"
								role="listbox"
								aria-label="Subject suggestions"
								bind:this={customSuggestList}
							>
								{#each customSuggestions as suggestion, index (suggestion.code)}
									<button
										type="button"
										role="option"
										id={customOptionId(index)}
										class="curriculum-custom__suggestion"
										aria-selected={customSuggestionIndex === index}
										onmousedown={(event) => event.preventDefault()}
										onclick={() => pickCustomSuggestion(suggestion.code)}
									>
										<span class="curriculum-custom__suggestion-code">
											{suggestion.code}
										</span>
										{#if suggestion.title}
											<span class="curriculum-custom__suggestion-title">
												{suggestion.title}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
					<button
						type="button"
						class="curriculum-custom__add"
						onclick={() => void addCustomSubject()}
						disabled={customAdding || editorSubjects.length >= 24 || !customInput.trim()}
					>
						Add
					</button>
				</div>
				<div class="curriculum-custom__rows">
					{#if editorSubjects.length === 0}
						<div class="curriculum-custom__empty">
							No subjects yet. Type a subject code above to start your own schedule.
						</div>
					{/if}
					{#each editorSubjects as code, index (code)}
						<div class="curriculum-custom__course">
							<div class="curriculum-custom__course-head">
								<span class="curriculum-custom__course-index">Input {index + 1}</span>
								<button
									type="button"
									class="curriculum-custom__course-remove"
									onclick={() => removeEditorSubject(index)}
									aria-label={`Remove ${code}`}
									title={`Remove ${code}`}
								>
									Remove
								</button>
							</div>
							<div class="curriculum-custom__course-body">
								<strong>{code}</strong>
								<span>{getCatalogTitle(code) || 'Live AMIS subject'}</span>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{:else if chips.length > 0}
			<div class="curriculum-codes" aria-label="Curriculum subjects">
				{#each chips as chip (chip.code)}
					{#if chip.role}
						<span class="curriculum-chip curriculum-chip--role" title="Filled by Create a Schedule">
							{curriculumChipLabel(chip.code)}
						</span>
					{:else}
						<button
							type="button"
							class="curriculum-chip"
							title={showAllSubjects
								? `View sections for ${curriculumChipLabel(chip.code)}`
								: `Add a ${curriculumChipLabel(chip.code)} section that fits the current schedule`}
							onclick={() => showAllSubjects ? searchCourse(chip.code) : void addSubjectToPlan(chip.code)}
						>
							{curriculumChipLabel(chip.code)}
						</button>
					{/if}
				{/each}
			</div>
		{/if}

		{#if curriculumStatus}
			<p class="curriculum-status" class:curriculum-status--error={typeof curriculumStatus !== 'string'} role="status">
				{#if typeof curriculumStatus === 'string'}
					{curriculumStatus}
				{:else}
					{curriculumStatus.error}
					{#if curriculumStatus.offerTermPicker}
						<button type="button" onclick={() => window.dispatchEvent(new Event('room-tba:open-term-picker'))}>
							Choose another term
						</button>
					{/if}
				{/if}
			</p>
		{/if}
	</div>

	<PlannerCreateSchedule
		bind:open={createOpen}
		{programCode}
		yearKey={curriculumYear}
		customCodes={customSubjects}
		{scopeLabel}
		ongenerated={handleGenerated}
	/>

	{#if !query.trim() && !browsing}
		<div class="course-search__empty">
			<p class="course-search__hint">
				Type a course code to see its sections, e.g. <strong>CMSC 12</strong> or
				<strong>MATH 27</strong>.
			</p>
			{#if planCourses.length > 0}
				<div class="course-search__chips" aria-label="Courses in this plan">
					{#each planCourses as code (code)}
						<button type="button" class="course-search__chip" onclick={() => searchCourse(code)}>
							{code}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{:else if courseLoading || (!courseCode && !browsing) || termId == null}
		<p class="course-search__note">Searching…</p>
	{:else}
		<div class="course-search__list" id="planner-course-results">
			<div class="course-search__list-container" bind:this={listEl}>
				{#each courseGroups as course, index (course.key)}
					{@const picked = selectedCount(course)}
					<div class="course-item" class:course-item--active={activeIndex === index}>
						<button
							type="button"
							class="course-item__header"
							class:course-item__header--active={activeIndex === index}
							aria-expanded={expanded.has(course.key)}
							data-active={activeIndex === index ? 'true' : undefined}
							onclick={() => {
								activeIndex = index;
								toggleExpanded(course.key);
							}}
						>
							<span class="course-item__code">
								{#if course.courseCode.includes('HK 12')}
									{course.courseCode}
									{#if stripHk12Title(course.title)}
										{' '}({stripHk12Title(course.title)})
									{/if}
								{:else}
									{course.courseCode}
								{/if}
							</span>
							<span class="course-item__meta">
								{#if picked > 0}
									<span class="course-item__picked">{picked} in plan</span>
								{/if}
								{course.offerings.length}
								section{course.offerings.length === 1 ? '' : 's'}
							</span>
							{#if course.title}
								<span class="course-item__title">
									{course.title}
								</span>
							{/if}
						</button>
						{#if expanded.has(course.key)}
							<ul class="course-item__sections">
								{#each course.offerings as offering (offering.key)}
									{@const key = offeringGroupKey(offering.courseCode, offering.section)}
									{@const added = plannerStore.addedKeys.has(key ?? '')}
									{@const hkBlocked = hkLimitBlocks(offering)}
									<li class="section-row">
										<div class="section-row__main">
											<span class="section-row__name">{offering.section}</span>
											{#each offering.sections as row (row.id)}
												<AmisInstructor
													term={termId}
													course={offering.courseCode}
													section={row.section ?? ''}
													type={row.type ?? ''}
												/>
											{/each}
											{#each offeringParts(offering) as part, i (i)}
												<span class="section-row__schedule">{part}</span>
											{/each}
										</div>
										<button
											type="button"
											class="section-row__toggle"
											class:section-row__toggle--added={added}
											aria-pressed={added}
											aria-label={added
												? `Remove ${offering.courseCode} ${offering.section} from plan`
												: hkBlocked
													? HK_LIMIT_MESSAGE
													: undefined}
											title={hkBlocked ? HK_LIMIT_MESSAGE : undefined}
											disabled={hkBlocked}
											onclick={() => togglePlan(offering)}
										>
											{added ? '✓ Added' : 'Add'}
										</button>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				{:else}
					{#if !browseError}
						<p class="course-search__note">No courses found this term.</p>
					{/if}
				{/each}
				{#if browsing && nextCursor}
					<div bind:this={sentinelEl} aria-hidden="true"></div>
				{/if}
			</div>
		</div>
		{#if browsing && (nextCursor || browseError)}
			<p class="course-search__note">
				{browseError ? 'Could not load courses.' : `${courseGroups.length} courses shown.`}
				<button type="button" class="course-search__chip" onclick={loadMore} disabled={loadingMore}>
					{loadingMore ? 'Loading…' : browseError ? 'Retry' : 'Show more'}
				</button>
			</p>
		{/if}
	{/if}
</aside>

<style>
	.course-search {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
		min-height: 0;
	}

	.course-search__box {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.375rem 0.625rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		border-radius: 0.5rem;
		background: var(--theme-surface, white);
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
		flex: 0 0 auto;
	}

	.course-search__box:focus-within {
		border-color: var(--theme-accent-text, hsl(5, 53%, 42%));
	}

	.course-search__box input {
		all: unset;
		flex: 1;
		min-width: 0;
		font-size: 0.875rem;
		color: var(--theme-text, hsl(0, 0%, 15%));
	}

	.curriculum-bar {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 6px;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 8px 10px;
		border: 1px solid var(--theme-border, #e7e5e4);
		border-radius: 0.5rem;
		background: var(--theme-surface-2, #fafaf9);
		color: var(--theme-text, #292524);
		font:
			13px/1.4 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
	}

	.curriculum-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 7px;
		width: 100%;
		min-width: 0;
	}

	.curriculum-label {
		font-size: 10px;
		font-weight: 750;
		color: var(--theme-text-muted, #57534e);
		text-transform: uppercase;
		letter-spacing: 0.04em;
		white-space: nowrap;
	}

	.curriculum-select {
		width: 100%;
		min-width: 0;
		max-width: 100%;
		height: 32px;
		margin: 0;
		padding: 5px 9px;
		border: 1px solid var(--theme-border-input, #d6d3d1);
		border-radius: 7px;
		background: var(--theme-surface, #fff);
		color: var(--theme-text, #292524);
		font:
			500 12px/1.2 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		text-overflow: ellipsis;
		box-shadow: 0 1px 2px #00000008;
	}

	.curriculum-select:focus {
		outline: 2px solid #e7c9c9;
		outline-offset: 1px;
		border-color: #a84646;
	}

	.curriculum-select option[value='__custom__'],
	.curriculum-select--custom {
		color: #1d4ed8;
		font-weight: 800;
		background-color: #eff6ff;
	}

	.curriculum-select--custom {
		padding-right: 2px;
		font-size: 11px;
	}

	.curriculum-btn {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		width: 100%;
		min-width: 0;
		min-height: 32px;
		box-sizing: border-box;
		padding: 6px 10px;
		border: 1px solid var(--theme-border-input, #c9a9a9);
		border-radius: 7px;
		background: var(--theme-surface, #fff);
		color: var(--theme-accent-text, #7b1113);
		font:
			700 12px/1.25 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		text-align: left;
		cursor: pointer;
		box-shadow: 0 1px 2px #00000005;
	}

	.curriculum-btn:hover:not(:disabled) {
		background: var(--theme-accent-soft, #fdf2f2);
		border-color: #c99a9a;
	}

	.curriculum-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
		box-shadow: none;
	}

	.curriculum-btn:focus-visible,
	.curriculum-custom button:focus-visible,
	.curriculum-custom input:focus-visible {
		outline: 2px solid #93c5fd;
		outline-offset: 2px;
	}

	.curriculum-btn--create {
		justify-content: center;
		min-height: 50px;
		padding: 12px 14px;
		border: 2px solid #5c0c0e;
		border-radius: 9px;
		background: linear-gradient(135deg, #b45309, #7b1113);
		color: #fff;
		font:
			900 16px/1.2 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		letter-spacing: 0.015em;
		text-align: center;
		box-shadow: 0 4px 14px #7b111345;
	}

	.curriculum-btn--create:hover:not(:disabled) {
		background: linear-gradient(135deg, #d97706, #991b1b);
		box-shadow: 0 6px 18px #7b111355;
	}

	.curriculum-btn--create:disabled {
		background: #a8a29e;
		border-color: #a8a29e;
		color: #fff;
		box-shadow: none;
	}

	.curriculum-codes {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		width: 100%;
		min-width: 0;
	}

	.curriculum-chip {
		display: inline-flex;
		align-items: center;
		max-width: 100%;
		margin: 0;
		padding: 3px 8px;
		border: 1px solid var(--theme-border-input, #d6d3d1);
		border-radius: 999px;
		background: var(--theme-surface, #fff);
		color: var(--theme-text-2, #44403c);
		font:
			650 10px/1.25 system-ui,
			sans-serif;
		white-space: normal;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.curriculum-chip:hover {
		border-color: #7b1113;
		color: #7b1113;
	}

	.curriculum-chip--role {
		cursor: default;
		opacity: 0.8;
	}

	.curriculum-chip--role:hover {
		border-color: var(--theme-border-input, #d6d3d1);
		color: var(--theme-text-2, #44403c);
	}

	.curriculum-status {
		margin: 0;
		padding: 2px 0 0;
		font:
			600 11px/1.35 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		color: var(--theme-text-2, #166534);
		overflow-wrap: anywhere;
	}

	.curriculum-status--error {
		color: var(--theme-danger-text, #991b1b);
	}

	.curriculum-status button {
		color: var(--theme-accent-text, currentColor);
		text-decoration: underline;
		cursor: pointer;
	}

	.curriculum-custom {
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 10px;
		border: 1px solid var(--theme-border, #e7e5e4);
		border-radius: 10px;
		background: var(--theme-surface, #fff);
		box-shadow: 0 2px 8px #0000000a;
	}

	.curriculum-custom__head {
		display: flex;
		align-items: center;
		gap: 4px;
		padding-bottom: 7px;
		border-bottom: 1px solid #f5f5f4;
	}

	.curriculum-custom__head > span:first-child {
		margin-right: auto;
		font-size: 11px;
		font-weight: 800;
		color: #7b1113;
		letter-spacing: 0.01em;
		white-space: nowrap;
	}

	.curriculum-custom__count {
		padding: 2px 5px;
		border: 1px solid #e7e5e4;
		border-radius: 999px;
		background: #f5f5f4;
		color: #57534e;
		font-size: 10px;
		font-weight: 800;
		white-space: nowrap;
	}

	.curriculum-custom__clear {
		padding: 4px 5px;
		border: 1px solid #fecaca;
		border-radius: 999px;
		background: #fff5f5;
		color: #991b1b;
		font:
			700 10px/1.2 system-ui,
			sans-serif;
		cursor: pointer;
	}

	.curriculum-custom__clear:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.curriculum-custom__addrow {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 7px;
		align-items: stretch;
	}

	.curriculum-custom__addbox {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
		height: 36px;
		padding: 0 9px;
		border: 1px solid #d6d3d1;
		border-radius: 8px;
		background: #fff;
		box-shadow: inset 0 1px 2px #00000005;
	}

	.curriculum-custom__suggestions {
		position: absolute;
		z-index: 30;
		top: calc(100% + 4px);
		right: 0;
		left: 0;
		box-sizing: border-box;
		max-height: 220px;
		margin: 0;
		padding: 4px;
		overflow-y: auto;
		border: 1px solid #d6d3d1;
		border-radius: 8px;
		background: #fff;
		box-shadow: 0 8px 24px #0000001a;
	}

	.curriculum-custom__suggestion {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1px;
		width: 100%;
		min-width: 0;
		padding: 6px 8px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: #292524;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.curriculum-custom__suggestion:hover,
	.curriculum-custom__suggestion[aria-selected='true'] {
		background: #fef2f2;
	}

	.curriculum-custom__suggestion-code {
		font-size: 12px;
		font-weight: 800;
		line-height: 1.25;
	}

	.curriculum-custom__suggestion-title {
		max-width: 100%;
		overflow: hidden;
		font-size: 10px;
		font-weight: 500;
		line-height: 1.3;
		color: #78716c;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.curriculum-custom__addbox:focus-within {
		outline: 2px solid #bbf7d0;
		border-color: #16a34a;
	}

	.curriculum-custom__addbox input {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		outline: 0;
		background: transparent;
		color: #292524;
		font:
			400 12px/1.2 system-ui,
			sans-serif;
	}

	.curriculum-custom__addbox input::placeholder {
		color: #a8a29e;
	}

	.curriculum-custom__add {
		height: 36px;
		padding: 0 14px;
		border: 1px solid #86efac;
		border-radius: 8px;
		background: #f0fdf4;
		color: #15803d;
		font:
			800 12px/1 system-ui,
			sans-serif;
		cursor: pointer;
		box-shadow: 0 1px 2px #00000005;
	}

	.curriculum-custom__add:hover:not(:disabled) {
		background: #dcfce7;
		border-color: #4ade80;
		color: #166534;
	}

	.curriculum-custom__add:disabled {
		opacity: 0.48;
		cursor: not-allowed;
	}

	.curriculum-custom__rows {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.curriculum-custom__course {
		display: flex;
		flex-direction: column;
		gap: 7px;
		padding: 9px 10px;
		border: 1px solid #e7e5e4;
		border-radius: 9px;
		background: #fff;
		box-shadow: 0 1px 2px #00000005;
	}

	.curriculum-custom__course-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.curriculum-custom__course-index {
		font-size: 11px;
		font-style: italic;
		font-weight: 600;
		color: #78716c;
	}

	.curriculum-custom__course-remove {
		padding: 5px 8px;
		border: 1px solid #fecaca;
		border-radius: 6px;
		background: #fff5f5;
		color: #b91c1c;
		font:
			700 10px/1 system-ui,
			sans-serif;
		cursor: pointer;
	}

	.curriculum-custom__course-remove:hover {
		background: #fee2e2;
		border-color: #fca5a5;
	}

	.curriculum-custom__course-body {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.curriculum-custom__course-body strong {
		font-size: 12px;
		font-weight: 800;
		color: #292524;
		letter-spacing: 0.01em;
	}

	.curriculum-custom__course-body span {
		display: -webkit-box;
		overflow: hidden;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		font-size: 10px;
		font-weight: 500;
		line-height: 1.35;
		color: #78716c;
	}

	.curriculum-custom__empty {
		padding: 10px 8px;
		border: 1px dashed #e7e5e4;
		border-radius: 8px;
		background: #fafaf9;
		color: #78716c;
		font-size: 11px;
		font-weight: 500;
		line-height: 1.4;
		text-align: center;
	}

	.course-search__empty {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0.25rem 0.125rem;
	}

	.course-search__hint {
		margin: 0;
		font-size: 0.875rem;
		line-height: 1.4;
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.course-search__chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}

	.course-search__chip {
		all: unset;
		box-sizing: border-box;
		padding: 0.25rem 0.625rem;
		border-radius: 999px;
		background: var(--theme-accent-soft, hsl(5, 53%, 95%));
		color: var(--theme-accent-text, hsl(5, 53%, 28%));
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;
	}

	.course-search__chip:hover,
	.course-search__chip:focus-visible {
		background: var(--theme-accent-soft, hsl(5, 53%, 90%));
	}

	.course-search__note {
		position: sticky;
		bottom: 0;
		margin: 0;
		padding: 0.5rem 0.375rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--theme-text-2, hsl(0, 0%, 28%));
		background: var(--theme-surface, hsl(0, 0%, 100%));
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 90%));
	}

	.course-search__list {
		margin: 0;
		padding: 0;
		gap: 0.375rem;
		overflow-y: auto;
		min-height: 0;
	}

	.course-search__list-container {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.course-item {
		border: 1px solid var(--theme-border, hsl(0, 0%, 90%));
		border-radius: 0.5rem;
		background: var(--theme-surface, white);
		overflow: hidden;
	}

	.course-item__header {
		all: unset;
		box-sizing: border-box;
		display: block;
		width: 100%;
		padding: 0.5rem 0.625rem;
		cursor: pointer;
	}

	.course-item__header:hover,
	.course-item__header:focus-visible,
	.course-item__header--active {
		background: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.course-item--active {
		border-color: var(--theme-accent-text, hsl(5, 53%, 42%));
		box-shadow: 0 0 0 1px var(--theme-accent-text, hsl(5, 53%, 42%));
	}

	.course-item__code {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--theme-text, hsl(0, 0%, 12%));
	}

	.course-item__meta {
		float: right;
		font-size: 0.75rem;
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}

	.course-item__picked {
		padding: 0.0625rem 0.375rem;
		border-radius: 999px;
		background: hsl(140, 60%, 94%);
		color: hsl(140, 60%, 25%);
		font-weight: 700;
	}

	.course-item__title {
		display: block;
		margin-top: 0.125rem;
		font-size: 0.8125rem;
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.course-item__sections {
		list-style: none;
		margin: 0;
		padding: 0.25rem 0.625rem 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 93%));
	}

	.section-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.section-row__main {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.section-row__name {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--theme-text, hsl(0, 0%, 20%));
	}

	.section-row__schedule {
		font-size: 0.75rem;
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}

	.section-row__toggle {
		all: unset;
		box-sizing: border-box;
		flex-shrink: 0;
		min-width: 2rem;
		padding: 0.1875rem 0.5rem;
		border: 1px solid hsl(5, 53%, 82%);
		border-radius: 999px;
		text-align: center;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
	}

	.section-row__toggle:hover,
	.section-row__toggle:focus-visible {
		background: var(--theme-accent-soft, hsl(5, 53%, 96%));
	}

	.section-row__toggle:disabled {
		opacity: 0.45;
		cursor: not-allowed;
		background: transparent;
	}

	.section-row__toggle--added,
	.section-row__toggle--added:hover,
	.section-row__toggle--added:focus-visible {
		background: hsl(140, 45%, 30%);
		border-color: hsl(140, 45%, 30%);
		color: white;
	}

	@media (max-width: 640px) {
		.course-search__box {
			padding: 0.625rem 0.75rem;
		}

		.course-search__box input {
			font-size: 1rem;
		}

		.course-search__note {
			font-size: 0.9375rem;
		}

		.course-item__header {
			min-height: 2.75rem;
			padding: 0.75rem;
		}

		.course-item__code {
			font-size: 0.9375rem;
		}

		.course-item__meta {
			font-size: 0.8125rem;
		}

		.course-item__title {
			font-size: 0.875rem;
		}

		.course-item__sections {
			gap: 0.5rem;
			padding: 0.5rem 0.75rem 0.75rem;
		}

		.section-row {
			gap: 0.75rem;
		}

		.section-row__name {
			font-size: 0.9375rem;
		}

		.section-row__schedule {
			font-size: 0.875rem;
		}

		.section-row__toggle {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			min-width: 3.5rem;
			min-height: 2.5rem;
			padding: 0 0.875rem;
			font-size: 0.875rem;
		}

		.course-search__hint {
			font-size: 0.9375rem;
		}

		.course-search__chip {
			min-height: 2.25rem;
			display: inline-flex;
			align-items: center;
			font-size: 0.9375rem;
		}
	}

	@media (max-width: 48rem) {
		.course-search {
			min-height: auto;
		}

		.course-search__list {
			overflow-y: visible;
		}

		.course-search__note {
			position: static;
			border-top: 0;
		}
	}
</style>
