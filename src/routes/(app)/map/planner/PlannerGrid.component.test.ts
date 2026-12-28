import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import PlannerGrid from './PlannerGrid.svelte';
import { formatMinutesRange } from '#lib/utils/planner/format.js';
import type { PlannedSection } from '#lib/utils/planner/types.js';

vi.mock('#lib/utils/context.js', () => ({
	getEscapeActions: () => ({ pushAction: vi.fn(), trigger: vi.fn() })
}));

const lateClass: PlannedSection = {
	courseCode: 'BA 116',
	section: 'FG',
	type: 'LEC',
	schedule: ['WF 05:30PM-07:00PM'],
	roomCode: 'CEM 110',
	courseTitle: 'Cost Accounting'
};

function renderGrid(section: PlannedSection) {
	const onremove = vi.fn();
	const onopenroom = vi.fn();
	render(PlannerGrid, {
		sections: [section],
		conflicts: [],
		alternatives: [],
		resolvedAlternativeCourses: [],
		onremove,
		onopenroom
	});
	return { onremove, onopenroom };
}

describe('PlannerGrid', () => {
	test('opens the remove actions upward above the grid bottom for late classes', async () => {
		const { onremove } = renderGrid(lateClass);

		await fireEvent.click(document.querySelector('.planner-block__label')!);
		const actions = document.querySelector('.planner-block__actions');
		expect(actions).toBeTruthy();
		expect(actions?.classList.contains('planner-block__actions--up')).toBe(true);

		const remove = screen.getByRole('button', { name: 'Remove' });
		expect(remove).toBeVisible();
		await fireEvent.click(remove);
		expect(onremove).toHaveBeenCalledWith('BA 116', 'FG');
		expect(formatMinutesRange(1050, 1140)).toContain('5:30');
	});

	test('opens the action card leftward for blocks in later-day columns', async () => {
		renderGrid({
			...lateClass,
			schedule: ['W 04:00PM-06:00PM']
		});

		await fireEvent.click(document.querySelector('.planner-block__label')!);
		const actions = document.querySelector('.planner-block__actions');
		expect(actions?.classList.contains('planner-block__actions--end')).toBe(true);
		expect(actions?.classList.contains('planner-block__actions--up')).toBe(true);
		expect(screen.getByRole('button', { name: 'Remove' })).toBeVisible();
		expect(screen.getByRole('button', { name: 'Open room' })).toBeVisible();
	});
});
