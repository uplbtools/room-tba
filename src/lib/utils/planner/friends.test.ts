import { describe, expect, it } from 'vitest';
import {
	bestWindows,
	dayCount,
	freeCounts,
	freeTogether,
	sameClass,
	sharedSections
} from './friends.js';
import type { PlannedSection } from './types.js';

const section = (courseCode: string, schedule: string[], extra: Partial<PlannedSection> = {}) =>
	({
		courseCode,
		section: 'A',
		type: 'LEC',
		schedule,
		roomCode: null,
		courseTitle: null,
		...extra
	}) satisfies PlannedSection;

const monday = (people: PlannedSection[][], opts = {}) =>
	freeTogether(people, opts).filter((w) => w.dayIndex === 0);

describe('freeTogether', () => {
	it('returns the whole day for each weekday when nobody has class', () => {
		const windows = freeTogether([[], []]);
		expect(windows).toHaveLength(5);
		expect(windows[0]).toEqual({ dayIndex: 0, startMin: 420, endMin: 1140 });
	});

	it('merges overlapping classes from different people', () => {
		const ana = [section('CMSC 21', ['M 08:00AM-10:00AM'])];
		const ben = [section('MATH 27', ['M 09:00AM-11:00AM'])];
		expect(monday([ana, ben])).toEqual([
			{ dayIndex: 0, startMin: 420, endMin: 480 },
			{ dayIndex: 0, startMin: 660, endMin: 1140 }
		]);
	});

	it('drops gaps shorter than the minimum and back-to-back classes', () => {
		const ana = [
			section('CMSC 21', ['M 07:00AM-10:00AM']),
			section('CMSC 22', ['M 10:00AM-12:00PM']),
			section('CMSC 56', ['M 12:15PM-07:00PM'])
		];
		expect(monday([ana])).toEqual([]);
	});

	it('ignores TBA and stale sections', () => {
		const ana = [
			section('CMSC 190', ['TBA']),
			section('CMSC 21', ['M 08:00AM-06:00PM'], { stale: true })
		];
		expect(monday([ana])).toEqual([{ dayIndex: 0, startMin: 420, endMin: 1140 }]);
	});

	it('includes Saturday only when someone has a Saturday class', () => {
		const ana = [section('HK 12', ['S 07:00AM-09:00AM'])];
		const saturday = freeTogether([ana]).filter((w) => w.dayIndex === 5);
		expect(saturday).toEqual([{ dayIndex: 5, startMin: 540, endMin: 1140 }]);
	});
});

describe('sharedSections', () => {
	it('lists sections two or more people share, with who', () => {
		const shared = sharedSections([
			{ name: 'Ana', sections: [section('CMSC 21', ['M 08:00AM-10:00AM'])] },
			{ name: 'Ben', sections: [section('CMSC 21', ['M 08:00AM-10:00AM'])] },
			{ name: 'Cy', sections: [section('CMSC 21', ['T 08:00AM-10:00AM'], { section: 'B' })] }
		]);
		expect(shared).toHaveLength(1);
		expect(shared[0]).toMatchObject({ courseCode: 'CMSC 21', section: 'A', names: ['Ana', 'Ben'] });
	});
});

describe('freeCounts and bestWindows', () => {
	const mon = (startMin: number, endMin: number) => ({ dayIndex: 0, startMin, endMin });
	const people = [[mon(8 * 60, 10 * 60)], [mon(9 * 60, 11 * 60)], []];

	it('counts who is free in each half hour', () => {
		const counts = freeCounts(people, 5);
		expect(counts[0][0]).toBe(3);
		expect(counts[0][2]).toBe(2);
		expect(counts[0][4]).toBe(1);
		expect(counts[0][6]).toBe(2);
		expect(counts[0][8]).toBe(3);
	});

	it('lists the longest all-free windows first', () => {
		const windows = bestWindows(freeCounts(people, 5), 3);
		expect(windows).toHaveLength(3);
		expect(windows[0]).toMatchObject({ free: 3, startMin: 7 * 60, endMin: 19 * 60 });
		expect(windows.every((w) => w.free === 3)).toBe(true);
	});

	it('falls back to the most people free when nobody is free together', () => {
		const busy = [[mon(7 * 60, 19 * 60)], [mon(7 * 60, 19 * 60)]];
		const windows = bestWindows(freeCounts(busy, 5), 2);
		expect(windows[0]).toMatchObject({ free: 2, dayIndex: 1 });
	});

	it('adds Saturday only when someone has a Saturday class', () => {
		expect(dayCount([[mon(480, 540)]])).toBe(5);
		expect(dayCount([[{ dayIndex: 5, startMin: 480, endMin: 540 }]])).toBe(6);
	});
});

describe('sameClass', () => {
	it('lists classes two or more members show', () => {
		const block = { courseCode: 'CMSC 21', section: 'T', type: 'LEC' };
		expect(
			sameClass([
				{ name: 'Mika', blocks: [block, block] },
				{ name: 'Bea', blocks: [block] },
				{ name: 'Jon', blocks: [{ ...block, courseCode: 'MATH 27' }] }
			])
		).toEqual([{ label: 'CMSC 21 LEC T', names: ['Mika', 'Bea'] }]);
	});
});
