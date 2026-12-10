import { sectionBlocks } from './conflicts.js';
import { sectionNaturalKey, type PlannedSection } from './types.js';

export type FreeWindow = { dayIndex: number; startMin: number; endMin: number };

export type Person = { name: string; sections: PlannedSection[] };

/** Gaps of at least `minLength` minutes when nobody in the group has class. */
export function freeTogether(
	people: PlannedSection[][],
	{ fromMin = 7 * 60, toMin = 19 * 60, minLength = 30 } = {}
): FreeWindow[] {
	const busy = people.flatMap((sections) =>
		sections.filter((s) => !s.stale).flatMap(sectionBlocks)
	);
	const days = busy.some((b) => b.dayIndex === 5) ? 6 : 5;
	const windows: FreeWindow[] = [];
	for (let dayIndex = 0; dayIndex < days; dayIndex++) {
		let cursor = fromMin;
		const blocks = busy
			.filter((b) => b.dayIndex === dayIndex)
			.sort((a, b) => a.startMin - b.startMin);
		for (const block of [...blocks, { startMin: toMin, endMin: toMin }]) {
			const end = Math.min(block.startMin, toMin);
			if (end - cursor >= minLength) windows.push({ dayIndex, startMin: cursor, endMin: end });
			cursor = Math.max(cursor, block.endMin);
			if (cursor >= toMin) break;
		}
	}
	return windows;
}

/** Sections that two or more people in the group are taking. */
export function sharedSections(people: Person[]) {
	const byKey = new Map<string, PlannedSection & { names: string[] }>();
	for (const person of people) {
		for (const section of person.sections) {
			if (section.stale) continue;
			const key = sectionNaturalKey(section);
			const entry = byKey.get(key) ?? { ...section, names: [] };
			if (!entry.names.includes(person.name)) entry.names.push(person.name);
			byKey.set(key, entry);
		}
	}
	return [...byKey.values()].filter((entry) => entry.names.length > 1);
}

export const GRID_FROM = 7 * 60;
export const GRID_TO = 19 * 60;
export const CELL_MIN = 30;
export const GRID_CELLS = (GRID_TO - GRID_FROM) / CELL_MIN;

export type Busy = { dayIndex: number; startMin: number; endMin: number };

/** Monday to Friday, plus Saturday once anyone has a Saturday class. */
export function dayCount(people: Busy[][]): 5 | 6 {
	return people.some((blocks) => blocks.some((b) => b.dayIndex === 5)) ? 6 : 5;
}

/** For each day and half hour from 7 AM to 7 PM, how many people have no class. */
export function freeCounts(people: Busy[][], days: number): number[][] {
	return Array.from({ length: days }, (_, dayIndex) =>
		Array.from({ length: GRID_CELLS }, (_, cell) => {
			const start = GRID_FROM + cell * CELL_MIN;
			const end = start + CELL_MIN;
			return people.filter(
				(blocks) =>
					!blocks.some((b) => b.dayIndex === dayIndex && b.startMin < end && b.endMin > start)
			).length;
		})
	);
}

export type BestWindow = FreeWindow & { free: number };

/** Runs of cells that all have `count` people free, as time windows. */
export function windowsAt(counts: number[][], count: number): BestWindow[] {
	const windows: BestWindow[] = [];
	counts.forEach((cells, dayIndex) => {
		let from = -1;
		for (let cell = 0; cell <= cells.length; cell++) {
			if (cells[cell] === count) {
				if (from < 0) from = cell;
			} else if (from >= 0) {
				windows.push({
					dayIndex,
					startMin: GRID_FROM + from * CELL_MIN,
					endMin: GRID_FROM + cell * CELL_MIN,
					free: count
				});
				from = -1;
			}
		}
	});
	return windows;
}

/** The longest windows where everyone is free, or where the most people are when nobody is. */
export function bestWindows(counts: number[][], total: number, limit = 3): BestWindow[] {
	if (total === 0) return [];
	const top = Math.max(...counts.flat());
	if (top === 0) return [];
	return windowsAt(counts, top)
		.sort((a, b) => b.endMin - b.startMin - (a.endMin - a.startMin) || a.dayIndex - b.dayIndex)
		.slice(0, limit);
}

/** Sections taken by two or more members who show their classes. */
export function sameClass(
	members: { name: string; blocks: { courseCode?: string; section?: string; type?: string }[] }[]
) {
	const byKey = new Map<string, { label: string; names: string[] }>();
	for (const member of members) {
		for (const b of member.blocks) {
			if (!b.courseCode) continue;
			const key = `${b.courseCode}::${b.type}::${b.section}`;
			const entry = byKey.get(key) ?? {
				label: `${b.courseCode} ${b.type} ${b.section}`,
				names: []
			};
			if (!entry.names.includes(member.name)) entry.names.push(member.name);
			byKey.set(key, entry);
		}
	}
	return [...byKey.values()].filter((entry) => entry.names.length > 1);
}
