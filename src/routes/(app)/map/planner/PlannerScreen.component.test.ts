import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import PlannerScreen from './PlannerScreen.svelte';
import { getClassesByCourseCode } from '#lib/functions/classes.remote.js';
import PlannerStore from '#lib/stores/new/data/PlannerStore.svelte.js';
import TermStore from '#lib/stores/new/data/TermStore.svelte.js';
import ToastStore from '#lib/stores/new/ui/ToastStore.svelte.js';
import type { ClassMapValue } from '#lib/utils/types.js';

vi.mock('#lib/functions/terms.remote.js', () => ({ getTerms: vi.fn() }));
vi.mock('#lib/functions/classes.remote.js', () => ({
	getClassesByCourseCode: vi.fn(async () => [])
}));
vi.mock('#lib/functions/final-exams.remote.js', () => ({ getFinalExams: vi.fn(async () => []) }));
vi.mock('#lib/utils/context.js', () => ({
	getPlannerStore: () => plannerStore,
	getFriendsStore: () => ({ memberships: [], planFor: () => null }),
	getTermStore: () => termStore,
	getToast: () => toastStore,
	getSearchInfo: () => ({}),
	getEscapeActions: () => ({ pushAction: vi.fn(), trigger: vi.fn() })
}));

vi.stubGlobal(
	'fetch',
	vi.fn(async () => Response.json({}))
);

const termStore = new TermStore();
termStore.init = async () => {};
const plannerStore = new PlannerStore(() => termStore.activeTermId);
const toastStore = new ToastStore();
const originalConfirm = window.confirm;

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

describe('PlannerScreen', () => {
	beforeEach(() => {
		localStorage.clear();
		termStore.activeTermId = 1252;
		plannerStore.plans = [];
		plannerStore.activePlanIdByTerm = {};
		plannerStore.resetHistory();
		vi.mocked(getClassesByCourseCode).mockClear();
	});

	test('renders as a dialog with course search and an empty grid', () => {
		render(PlannerScreen);
		expect(screen.getByRole('dialog')).toBeTruthy();
		expect(screen.getByPlaceholderText(/Search courses/i)).toBeVisible();
		expect(document.querySelector('.planner-grid')).toBeTruthy();
		expect(document.querySelectorAll('.planner-block')).toHaveLength(0);
	});

	test('renders grid blocks and section list for a seeded plan', async () => {
		const rows = [row({}), row({ id: 2, type: 'LAB', schedule: ['F 01:00PM-04:00PM'] })];
		vi.mocked(getClassesByCourseCode).mockImplementationOnce((async () => rows) as never);
		plannerStore.addOffering(rows);
		render(PlannerScreen);
		// MW LEC = 2 blocks + F LAB = 1 block
		await vi.waitFor(() => expect(document.querySelectorAll('.planner-block')).toHaveLength(3));
		// Sections list groups by course: a "CMSC 128" header + its parts.
		await vi.waitFor(() =>
			expect(document.querySelector('.planner-offering__course')?.textContent).toContain('CMSC 128')
		);
		expect(
			[...document.querySelectorAll('.planner-offering__part-section')].map((el) =>
				el.textContent?.trim()
			)
		).toContain('AB-1L');
		expect(screen.getByText('All clear')).toBeVisible();
	});

	test('shows conflict badge and outlines for overlapping sections', async () => {
		plannerStore.addOffering([row({})]);
		plannerStore.addOffering([
			row({
				id: 5,
				courseCode: 'MATH 27',
				section: 'B-2',
				schedule: ['M 07:30AM-08:30AM']
			})
		]);
		render(PlannerScreen);
		expect(await screen.findByText('1 conflict')).toBeVisible();
		expect(document.querySelectorAll('.planner-block--conflict').length).toBeGreaterThan(0);
		expect(screen.getByText('CMSC 128 AB-1L overlaps MATH 27 B-2')).toBeVisible();
		expect(document.querySelector('.planner-conflicts')?.textContent).toMatch(/Mon\s+7:30–8 AM/);
		const widths = [...document.querySelectorAll<HTMLElement>('.planner-block--conflict')].map(
			(el) => el.style.width
		);
		expect(widths.every((w) => w.includes('50%'))).toBe(true);
	});

	test('lists TBA sections under Unscheduled', async () => {
		plannerStore.addOffering([row({ courseCode: 'PE 2', section: 'C-1', schedule: ['TBA'] })]);
		render(PlannerScreen);
		expect(await screen.findByText('Unscheduled (TBA)')).toBeVisible();
		expect(document.querySelectorAll('.planner-block')).toHaveLength(0);
	});

	// Regression (#506 drag-to-switch-section): drag targets come from the
	// section alternatives loaded on mount.
	test('loads section alternatives on mount so drag-to-switch has targets', async () => {
		plannerStore.addOffering([row({})]);
		render(PlannerScreen);
		await vi.waitFor(() => {
			expect(getClassesByCourseCode).toHaveBeenCalledWith(
				expect.objectContaining({ courseCode: 'CMSC 128' })
			);
		});
	});

	test('links the plan to GradeSim for its term', async () => {
		plannerStore.addOffering([row({})]);
		render(PlannerScreen);
		const link = (await screen.findByText('Open in GradeSim')).closest('a');
		expect(link?.getAttribute('href')).toBe(
			'https://gradesim.uplb.tools/?take=CMSC%20128&term=1252#planner'
		);
	});

	test('embedded planner closes through the AMIS frame and exposes instructor slots', async () => {
		const rows = [row({})];
		vi.mocked(getClassesByCourseCode).mockImplementationOnce((async () => rows) as never);
		plannerStore.addOffering(rows);
		const postMessage = vi.fn();
		vi.stubGlobal('parent', { postMessage });
		render(PlannerScreen, { embedded: true });

		await vi.waitFor(() => expect(document.querySelector('[data-amis-instructor]')).toBeTruthy());
		const slot = document.querySelector('[data-amis-instructor]');
		expect(slot?.getAttribute('data-course')).toBe('CMSC 128');
		expect(slot?.getAttribute('data-section')).toBe('AB-1L');
		expect(slot?.getAttribute('data-type')).toBe('LEC');
		expect(document.querySelector('[data-amis-connect]')?.getAttribute('data-term')).toBe('1252');

		await fireEvent.click(screen.getByRole('button', { name: 'Close planner' }));
		expect(postMessage).toHaveBeenCalledWith(
			{ type: 'ROOM_TBA_PLANNER_CLOSE' },
			'https://amis.uplb.edu.ph'
		);
		vi.unstubAllGlobals();
	});

	test('embedded Open in GradeSim hands the courses to the AMIS frame', async () => {
		plannerStore.addOffering([row({})]);
		const onOpenGradeSim = vi.fn();
		render(PlannerScreen, { embedded: true, onOpenGradeSim });

		const link = await screen.findByRole('link', { name: /Open in GradeSim/i });
		const click = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(click);
		expect(click.defaultPrevented).toBe(true);
		expect(onOpenGradeSim).toHaveBeenCalledWith({ term: 1252, codes: ['CMSC 128'] });
	});

	test('lists stored instructor initials next to a planned section', async () => {
		plannerStore.addOffering([row({ instructorInitials: 'JPDC' })]);
		render(PlannerScreen);
		expect(await screen.findByText('JPDC')).toBeTruthy();
	});

	test('plan tabs switch between plans', async () => {
		plannerStore.addOffering([row({})]);
		plannerStore.createPlan();
		render(PlannerScreen);
		const tabs = screen.getAllByRole('tab');
		expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Untitled Plan 1', 'Untitled Plan 2']);
	});

	test('Escape in the search box clears it instead of closing the planner', async () => {
		render(PlannerScreen);
		const search = screen.getByPlaceholderText(/Search courses/i) as HTMLInputElement;
		await Promise.resolve();
		search.focus();
		await fireEvent.input(search, { target: { value: 'CHEM' } });
		await fireEvent.keyDown(search, { key: 'Escape' });
		expect(search.value).toBe('');
		expect(screen.getByRole('dialog')).toBeTruthy();
	});

	test('asks before deleting a plan that has classes', async () => {
		plannerStore.addOffering([row({})]);
		const label = plannerStore.activePlan?.label ?? '';
		const confirm = vi.fn(() => false);
		window.confirm = confirm;
		render(PlannerScreen);

		await fireEvent.click(await screen.findByRole('button', { name: `Delete ${label}` }));
		expect(confirm).toHaveBeenCalledWith(expect.stringContaining('1 class'));
		expect(plannerStore.activePlan?.sections).toHaveLength(1);

		confirm.mockReturnValue(true as never);
		await fireEvent.click(await screen.findByRole('button', { name: `Delete ${label}` }));
		expect(plannerStore.activePlan?.sections ?? []).toHaveLength(0);
		window.confirm = originalConfirm;
	});

	test('deletes an empty plan without asking', async () => {
		plannerStore.ensurePlanForActiveTerm();
		const label = plannerStore.activePlan?.label ?? '';
		const confirm = vi.fn(() => true);
		window.confirm = confirm;
		render(PlannerScreen);

		await fireEvent.click(await screen.findByRole('button', { name: `Delete ${label}` }));
		expect(confirm).not.toHaveBeenCalled();
		window.confirm = originalConfirm;
	});

	test('separates HK 12 activities into their own groups and removes only that one', async () => {
		plannerStore.addOffering([
			row({
				id: 11,
				courseCode: 'HK 12',
				section: 'BC1',
				type: 'LAB',
				schedule: ['F 09:00AM-11:00AM'],
				roomCode: 'SWIMMING POOL',
				courseTitle: 'Human Kinetics Activities (SWIMMING (MALE))'
			})
		]);
		plannerStore.addOffering([
			row({
				id: 12,
				courseCode: 'HK 12',
				section: 'TU7',
				type: 'LAB',
				schedule: ['Th 09:00AM-11:00AM'],
				roomCode: 'BASKETBALL COURT',
				courseTitle: 'Human Kinetics Activities (HANDBALL (FEMALE))'
			})
		]);
		render(PlannerScreen);

		await vi.waitFor(() => expect(document.querySelectorAll('.planner-offering')).toHaveLength(2));
		expect(screen.getByText('Human Kinetics Activities (SWIMMING (MALE))')).toBeVisible();
		expect(screen.getByText('Human Kinetics Activities (HANDBALL (FEMALE))')).toBeVisible();
		const removeButtons = [
			...document.querySelectorAll<HTMLButtonElement>('.planner-offering__remove')
		];
		expect(removeButtons).toHaveLength(2);
		await fireEvent.click(removeButtons[0]!);
		expect(plannerStore.activePlan?.sections.map((s) => s.section)).toEqual(['TU7']);
	});

	test('Undo and Redo buttons restore the planner state', async () => {
		plannerStore.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		render(PlannerScreen);
		const undo = await screen.findByRole('button', { name: 'Undo last planner change' });
		const redo = screen.getByRole('button', { name: 'Redo last planner change' });
		expect(undo).toBeEnabled();
		expect(redo).toBeDisabled();

		await fireEvent.click(undo);
		expect(plannerStore.activePlan?.sections ?? []).toEqual([]);
		expect(undo).toBeDisabled();
		expect(redo).toBeEnabled();

		await fireEvent.click(redo);
		expect(plannerStore.activePlan?.sections).toHaveLength(1);
		expect(undo).toBeEnabled();
		expect(redo).toBeDisabled();
	});

	test('Ctrl+Z and Ctrl+Y undo and redo, but not while typing', async () => {
		plannerStore.addOffering([row({ id: 1, section: 'AB', type: 'LEC' })]);
		plannerStore.addOffering([
			row({
				id: 2,
				courseCode: 'MATH 27',
				section: 'B-2',
				type: 'LEC',
				schedule: ['T 10:00AM-11:00AM']
			})
		]);
		render(PlannerScreen);
		const search = (await screen.findByPlaceholderText(/Search courses/i)) as HTMLInputElement;

		await fireEvent.keyDown(search, { key: 'z', ctrlKey: true });
		expect(plannerStore.activePlan?.sections).toHaveLength(2);

		await fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
		expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual(['CMSC 128']);

		await fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
		expect(plannerStore.activePlan?.sections.map((s) => s.courseCode)).toEqual([
			'CMSC 128',
			'MATH 27'
		]);
	});
});
