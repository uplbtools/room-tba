import { describe, expect, it } from 'vitest';
import { bestWindows, dayCount, freeCounts, sameClass } from './friends.js';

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
