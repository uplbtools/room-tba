import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getClassesByCourseCode } from '#lib/functions/classes.remote.js';
import PlannerStore from './new/data/PlannerStore.svelte.js';
import { PLANNER_LS_KEY } from './store-types.js';
import type { ClassMapValue } from '#lib/utils/types.js';

const row = (overrides: Partial<ClassMapValue>): ClassMapValue => ({
	id: 1,
	courseCode: 'CMSC 128',
	section: 'AB-1L',
	type: 'LEC',
	schedule: ['MW 07:00AM-08:00AM'],
	roomCode: 'ICS MH1',
	directions: null,
	courseTitle: 'Software Engineering',
	roomId: 1,
	termId: 1252,
	...overrides
});

vi.mock('#lib/functions/classes.remote.js', () => ({ getClassesByCourseCode: vi.fn() }));

describe('PlannerStore', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	const makeStore = (termId: number | null = 1252) => {
		const store = new PlannerStore(() => termId);
		store.init();
		return store;
	};

	test('addOffering creates first plan and adds LEC+LAB together, deduped', () => {
		const store = makeStore();
		const rows = [row({}), row({ id: 2, type: 'LAB', schedule: ['F 01:00PM-04:00PM'] })];
		store.addOffering(rows);
		store.addOffering(rows);
		expect(store.activePlan?.label).toBe('Untitled Plan 1');
		expect(store.activePlan?.sections).toHaveLength(2);
		expect(store.addedKeys.has('CMSC 128::AB-1L')).toBe(true);
	});

	test('removeOffering removes all section rows of the offering', () => {
		const store = makeStore();
		store.addOffering([row({}), row({ id: 2, type: 'LAB' })]);
		store.removeOffering('CMSC 128', 'AB-1L');
		expect(store.activePlan?.sections).toEqual([]);
		expect(store.addedKeys.size).toBe(0);
	});

	test('removing the lab also removes its paired lecture (one enrollment unit)', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, section: 'AB', type: 'LEC' }),
			row({ id: 2, section: 'AB-1L', type: 'LAB' })
		]);
		// Remove via the lab; the lecture "AB" must go with it.
		store.removeOffering('CMSC 128', 'AB-1L');
		expect(store.activePlan?.sections).toEqual([]);
	});

	test('removing the lecture also removes its lab', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, section: 'AB', type: 'LEC' }),
			row({ id: 2, section: 'AB-1L', type: 'LAB' })
		]);
		store.removeOffering('CMSC 128', 'AB');
		expect(store.activePlan?.sections).toEqual([]);
	});

	test('removing a compact recit (WX1R) also removes lecture WX (#799)', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, courseCode: 'STAT 135', section: 'WX', type: 'LEC' }),
			row({ id: 2, courseCode: 'STAT 135', section: 'WX1R', type: 'RCT' })
		]);
		store.removeOffering('STAT 135', 'WX1R');
		expect(store.activePlan?.sections).toEqual([]);
	});

	test('removing lecture WX also removes its compact recit (#799)', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, courseCode: 'STAT 135', section: 'WX', type: 'LEC' }),
			row({ id: 2, courseCode: 'STAT 135', section: 'WX1R', type: 'RCT' })
		]);
		store.removeOffering('STAT 135', 'WX');
		expect(store.activePlan?.sections).toEqual([]);
	});

	test('a second HK 12 activity is added alongside the first, not swapped in', () => {
		const store = makeStore();
		store.replaceCourse('HK 12', [
			row({
				id: 1,
				courseCode: 'HK 12',
				section: 'AB1',
				type: 'LAB',
				courseTitle: 'Human Kinetics Activities (Taekwondo)'
			})
		]);
		store.replaceCourse('HK 12', [
			row({
				id: 2,
				courseCode: 'HK 12',
				section: 'BC3',
				type: 'LAB',
				courseTitle: 'Human Kinetics Activities (Swimming (Male))'
			})
		]);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['AB1', 'BC3']);
	});

	test('picking another section of the same HK 12 activity still swaps it', () => {
		const store = makeStore();
		store.replaceCourse('HK 12', [
			row({
				id: 1,
				courseCode: 'HK 12',
				section: 'AB1',
				type: 'LAB',
				courseTitle: 'Human Kinetics Activities (Taekwondo)'
			})
		]);
		store.replaceCourse('HK 12', [
			row({
				id: 2,
				courseCode: 'HK 12',
				section: 'CD2',
				type: 'LAB',
				courseTitle: 'Human Kinetics Activities (TAEKWONDO)'
			})
		]);
		expect(store.activePlan?.sections.map((s) => s.section)).toEqual(['CD2']);
	});

	test('dragging one HK 12 block swaps that activity without duplicating it', () => {
		const store = makeStore();
		const hk = (id: number, section: string, activity: string) =>
			row({
				id,
				courseCode: 'HK 12',
				section,
				type: 'LAB',
				courseTitle: `Human Kinetics Activities (${activity})`
			});
		store.addOffering([hk(1, 'BC1', 'SWIMMING (MALE)')]);
		store.addOffering([hk(2, 'TU7', 'HANDBALL (FEMALE)')]);
		store.swapCourseSection('HK 12', 'TU7', [hk(4, 'BC8', 'VOLLEYBALL (MALE)')]);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['BC1', 'BC8']);

		// Dragging onto an activity already in the plan must not leave two copies.
		store.swapCourseSection('HK 12', 'BC1', [hk(5, 'BC8', 'VOLLEYBALL (MALE)')]);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['BC8']);
	});

	test('dragging a paired lecture or lab swaps the full enrollment unit', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		store.addOffering([row({ id: 2, section: 'AB-1L', type: 'LAB' })]);
		store.swapCourseSection('CMSC 128', 'AB-1L', [
			row({ id: 3, section: 'CD', type: 'LEC' }),
			row({ id: 4, section: 'CD-1L', type: 'LAB' })
		]);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['CD', 'CD-1L']);
	});

	test('limits a plan to two HK subjects', () => {
		const store = makeStore();
		const hk = (id: number, code: string, section: string, activity: string) =>
			row({
				id,
				courseCode: code,
				section,
				type: code === 'HK 11' ? 'LEC' : 'LAB',
				courseTitle: `Human Kinetics Activities (${activity})`
			});
		expect(store.addOffering([hk(1, 'HK 11', 'AB1', 'FITNESS')])).toBe(true);
		expect(store.addOffering([hk(2, 'HK 12', 'BC1', 'SWIMMING (MALE)')])).toBe(true);
		expect(store.replaceCourse('HK 12', [hk(3, 'HK 12', 'CD2', 'AIKIDO')])).toBe(false);
		expect(store.addOffering([hk(3, 'HK 12', 'CD2', 'AIKIDO')])).toBe(false);
		expect(store.activePlan?.sections.map((s) => s.section)).toEqual(['AB1', 'BC1']);

		// Replacing one of the two HK subjects (same activity, different section) still works.
		expect(store.replaceCourse('HK 11', [hk(4, 'HK 11', 'BC2', 'FITNESS')])).toBe(true);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['BC1', 'BC2']);
		expect(store.swapCourseSection('HK 12', 'BC1', [hk(5, 'HK 12', 'CD2', 'AIKIDO')])).toBe(true);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['BC2', 'CD2']);
	});

	test('refreshActivePlan does NOT stale a section whose course was not fetched', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		// Fetched a different course only — the just-added CMSC 128 must not flag.
		store.refreshActivePlan([], new Set(['OTHER 1']));
		expect(store.activePlan?.sections.every((s) => !s.stale)).toBe(true);
	});

	test('refreshActivePlan stales a section only when its fetched course dropped it', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		store.refreshActivePlan([], new Set(['CMSC 128']));
		expect(store.activePlan?.sections.every((s) => s.stale)).toBe(true);
	});

	test('removeSections removes exact linked lecture and lab rows', () => {
		const store = makeStore();
		const rows = [
			row({ id: 1, section: 'AB', type: 'LEC' }),
			row({ id: 2, section: 'AB-1L', type: 'LAB' })
		];
		store.addOffering(rows);
		store.removeSections(rows);
		expect(store.activePlan?.sections).toEqual([]);
	});

	test('replaceCourse swaps every planned row of the course, labs included', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, section: 'AB', type: 'LEC' }),
			row({ id: 2, section: 'AB-1L', type: 'LAB' })
		]);
		store.replaceCourse('CMSC 128', [
			row({ id: 3, section: 'CD', type: 'LEC' }),
			row({ id: 4, section: 'CD-2L', type: 'LAB' })
		]);
		expect(store.activePlan?.sections.map((s) => s.section).sort()).toEqual(['CD', 'CD-2L']);
	});

	test('rows without natural key are skipped', () => {
		const store = makeStore();
		store.addOffering([row({ courseCode: null })]);
		expect(store.plans).toEqual([]);
	});

	test('plans are per term and labels count up Untitled Plan 1, Untitled Plan 2', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const planB = store.createPlan();
		expect(planB?.label).toBe('Untitled Plan 2');
		expect(store.activePlan?.id).toBe(planB?.id);
		expect(store.plansForTerm).toHaveLength(2);
		store.addOffering([row({ id: 3, termId: 1253, courseCode: 'MATH 27' })]);
		expect(store.plans.find((p) => p.termId === 1253)?.label).toBe('Untitled Plan 1');
		expect(store.plansForTerm).toHaveLength(2); // active term still 1252
	});

	test('selectPlan and deletePlan update the active pointer', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const planA = store.activePlan!;
		const planB = store.createPlan()!;
		store.selectPlan(planA.id);
		expect(store.activePlan?.id).toBe(planA.id);
		store.deletePlan(planA.id);
		expect(store.activePlan?.id).toBe(planB.id);
	});

	test('deletePlan replaces the last plan for a term with a fresh empty plan', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const only = store.activePlan!;
		store.deletePlan(only.id);
		expect(store.plansForTerm).toHaveLength(1);
		expect(store.activePlan?.id).not.toBe(only.id);
		expect(store.activePlan?.sections).toEqual([]);
		expect(store.activePlan?.label).toBe('Untitled Plan 1');
	});

	test('ensurePlanForActiveTerm creates a plan when the term has none', () => {
		const store = makeStore();
		expect(store.plansForTerm).toHaveLength(0);
		const created = store.ensurePlanForActiveTerm();
		expect(created).not.toBeNull();
		expect(store.plansForTerm).toHaveLength(1);
		expect(store.activePlan?.id).toBe(created!.id);
		expect(store.ensurePlanForActiveTerm()?.id).toBe(created!.id);
	});

	test('conflicts derive from the active plan', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		store.addOffering([
			row({
				id: 9,
				courseCode: 'MATH 27',
				section: 'B-2',
				schedule: ['M 07:30AM-08:30AM']
			})
		]);
		expect(store.conflicts).toHaveLength(1);
	});

	test('persists to localStorage and hydrates in a new instance', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		expect(localStorage.getItem(PLANNER_LS_KEY)).toContain('CMSC 128');

		const rehydrated = makeStore();
		expect(rehydrated.activePlan?.sections).toHaveLength(1);
		expect(rehydrated.activePlan?.label).toBe('Untitled Plan 1');
	});

	test('importShared creates and selects a new plan', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const imported = store.importShared(1252, [
			{
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['TBA'],
				roomCode: null,
				courseTitle: null
			}
		]);
		expect(store.activePlan?.id).toBe(imported.id);
		expect(imported.label).toBe('Untitled Plan 2');
	});

	test('importShared fills an empty plan of the term instead of adding another', () => {
		const store = makeStore();
		const empty = store.ensurePlanForActiveTerm()!;
		const imported = store.importShared(1252, [
			{
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['TBA'],
				roomCode: null,
				courseTitle: null
			}
		]);
		expect(imported.id).toBe(empty.id);
		expect(store.plansForTerm).toHaveLength(1);
		expect(store.activePlan?.sections).toHaveLength(1);
	});

	test('refreshActivePlan updates matches and marks misses stale', () => {
		const store = makeStore();
		store.addOffering([row({}), row({ id: 2, type: 'LAB' })]);
		store.refreshActivePlan([row({ roomCode: 'NEW ROOM' })]);
		const sections = store.activePlan!.sections;
		expect(sections.find((s) => s.type === 'LEC')?.roomCode).toBe('NEW ROOM');
		expect(sections.find((s) => s.type === 'LAB')?.stale).toBe(true);
	});

	test('duplicatePlan clones sections into a new selected plan', () => {
		const store = makeStore();
		store.addOffering([row({}), row({ id: 2, type: 'LAB' })]);
		const source = store.activePlan!;
		const copy = store.duplicatePlan(source.id);
		expect(copy).not.toBeNull();
		expect(copy!.id).not.toBe(source.id);
		expect(copy!.label).toBe('Untitled Plan 1 copy');
		expect(copy!.sections).toHaveLength(2);
		// Deep copy — mutating the copy must not touch the source.
		copy!.sections.pop();
		expect(source.sections).toHaveLength(2);
		expect(store.activePlan?.id).toBe(copy!.id);
	});

	test('duplicating twice gives distinct suffixed labels', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const source = store.activePlan!;
		store.duplicatePlan(source.id);
		const second = store.duplicatePlan(source.id);
		expect(second!.label).toBe('Untitled Plan 1 copy (2)');
	});

	test('renamePlan trims, ignores empty, and de-duplicates', () => {
		const store = makeStore();
		store.addOffering([row({})]);
		const a = store.activePlan!;
		const b = store.createPlan()!; // "Untitled Plan 2"
		store.renamePlan(a.id, '  My schedule  ');
		expect(store.plans.find((p) => p.id === a.id)?.label).toBe('My schedule');
		// Empty rename is ignored.
		store.renamePlan(b.id, '   ');
		expect(store.plans.find((p) => p.id === b.id)?.label).toBe('Untitled Plan 2');
		// Collision with an existing label gets a numeric suffix.
		store.renamePlan(b.id, 'My schedule');
		expect(store.plans.find((p) => p.id === b.id)?.label).toBe('My schedule (2)');
	});

	test('your name is remembered', () => {
		const store = makeStore();
		store.setMyName(' Ana ');
		expect(makeStore().myName).toBe('Ana');
	});

	test('AMIS classes replace the database list for their term only', async () => {
		vi.mocked(getClassesByCourseCode).mockResolvedValue([row({ id: 9, roomId: 5 })] as never);
		const store = makeStore();
		const amis = {
			course_code: 'CMSC 128',
			course: { title: 'Software Engineering' },
			section: 'AB-2L',
			type: 'LEC',
			facility_id: 'ICS MH2',
			class_dates: [{ date: 'MW', start_time: '9:00AM', end_time: '10:00AM' }]
		};
		store.setLiveClasses({ term: 1252, classes: [amis] });
		expect((await store.classesByCourseCode(1252, 'CMSC 128')).map((r) => r.section)).toEqual([
			'AB-2L'
		]);
		expect((await store.classesByCourseCode(1253, 'CMSC 128')).map((r) => r.section)).toEqual([
			'AB-1L'
		]);
		store.setLiveClasses({ term: 'x', classes: [amis] });
		expect(store.liveClasses?.termId).toBe(1252);
	});

	test('undo and redo restore section changes and clear redo on new edits', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		store.addOffering([
			row({
				id: 2,
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['T 10:00AM-11:00AM']
			})
		]);
		expect(store.canUndo).toBe(true);
		expect(store.canRedo).toBe(false);

		expect(store.undo()).toBe(true);
		expect(store.activePlan?.sections.map((s) => s.courseCode)).toEqual(['CMSC 128']);
		expect(store.canRedo).toBe(true);

		expect(store.redo()).toBe(true);
		expect(store.activePlan?.sections.map((s) => s.courseCode)).toEqual([
			'CMSC 128',
			'MATH 27'
		]);

		store.undo();
		store.addOffering([row({ id: 3, courseCode: 'STS 1', section: 'C', type: 'LEC' })]);
		expect(store.canRedo).toBe(false);
		expect(store.activePlan?.sections.map((s) => s.courseCode)).toEqual(['CMSC 128', 'STS 1']);
	});

	test('metadata refreshes and notes do not create undo entries', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		expect(store.undoStack).toHaveLength(1);

		store.refreshActivePlan([
			row({
				id: 1,
				section: 'AB',
				type: 'LEC',
				roomCode: 'NEW ROOM',
				courseTitle: 'Updated Title'
			})
		]);
		expect(store.undoStack).toHaveLength(1);
		expect(store.activePlan?.sections[0]?.roomCode).toBe('NEW ROOM');

		store.updateSectionNote('CMSC 128', 'AB', 'LEC', 'Dr. Santos');
		expect(store.undoStack).toHaveLength(1);

		expect(store.undo()).toBe(true);
		expect(store.activePlan?.sections ?? []).toEqual([]);
	});

	test('generated schedules undo as one step, including a new plan tab', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		const originalPlanId = store.activePlan?.id;
		expect(
			store.applyGeneratedSchedule(
				[
					{
						courseCode: 'MATH 27',
						section: 'B-2',
						type: 'LEC',
						schedule: ['M 10:00AM-11:00AM'],
						roomCode: null,
						courseTitle: null
					}
				],
				{ newPlan: true, label: 'Generated' }
			)
		).not.toBeNull();
		expect(store.plansForTerm).toHaveLength(2);
		expect(store.activePlan?.label).toBe('Generated');

		expect(store.undo()).toBe(true);
		expect(store.plansForTerm).toHaveLength(1);
		expect(store.activePlan?.id).toBe(originalPlanId);
		expect(store.activePlan?.sections.map((s) => s.section)).toEqual(['AB']);

		expect(store.redo()).toBe(true);
		expect(store.activePlan?.label).toBe('Generated');
		expect(store.activePlan?.sections.map((s) => s.courseCode)).toEqual(['MATH 27']);
	});

	test('batch groups several mutations into one undo entry', () => {
		const store = makeStore();
		store.addOffering([
			row({ id: 1, section: 'AB', type: 'LEC' }),
			row({
				id: 2,
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['T 10:00AM-11:00AM']
			})
		]);
		store.batch(() => {
			store.removeCourse('CMSC 128');
			store.removeCourse('MATH 27');
		});
		expect(store.activePlan?.sections).toEqual([]);
		expect(store.undo()).toBe(true);
		expect(store.activePlan?.sections).toHaveLength(2);
	});

	test('undo and redo history survives a new store instance', () => {
		const store = makeStore();
		store.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		store.addOffering([
			row({
				id: 2,
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['T 10:00AM-11:00AM']
			})
		]);

		const reloaded = makeStore();
		expect(reloaded.canUndo).toBe(true);
		expect(reloaded.undo()).toBe(true);
		expect(reloaded.activePlan?.sections.map((s) => s.courseCode)).toEqual(['CMSC 128']);

		const again = makeStore();
		expect(again.canRedo).toBe(true);
		expect(again.redo()).toBe(true);
		expect(again.activePlan?.sections.map((s) => s.courseCode)).toEqual([
			'CMSC 128',
			'MATH 27'
		]);
	});
});
