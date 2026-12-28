import { noRoomNeededLabel } from '#lib/amis/room-scheduled-types.js';
import type { SearchInfoState } from '#lib/stores/store-types.js';
import type { Building, DormData, EventData, OrgData, PlaceData } from './types';

type Suggestion = {
	value: string;
	entityId?: number;
	category: Exclude<SearchInfoState['category'], null>;
	eventSlug?: string;
	building?: Building;
	event?: EventData;
};

const MAX_SUGGESTIONS = 8;
const MAX_PER_CATEGORY = 4;

function takeMatches<T>(
	items: T[],
	predicate: (item: T) => boolean,
	map: (item: T) => Suggestion
): Suggestion[] {
	const out: Suggestion[] = [];
	for (const item of items) {
		if (!predicate(item)) continue;
		out.push(map(item));
		if (out.length >= MAX_PER_CATEGORY) break;
	}
	return out;
}

const COURSE_CODE_QUERY = /^([A-Za-z]{2,8})[\s-]*(\d{1,4}[A-Za-z]?)$/;

/** "cmsc12" / "CMSC-12" / " CMSC  12 " gives "CMSC 12". Null when it isn't shaped like a code. */
export function normalizeCourseQuery(query: string): string | null {
	const match = COURSE_CODE_QUERY.exec(query.trim());
	return match ? `${match[1].toUpperCase()} ${match[2].toUpperCase()}` : null;
}

/**
 * Canonical prefix for course search boxes: case, spacing and punctuation
 * forgiving, and keeps partial queries ("cmsc", "cmsc2") usable for lookup.
 * "cmsc21" / "CMSC-21" -> "CMSC 21". Null only when nothing is left.
 */
export function normalizeCoursePrefix(query: string): string | null {
	const cleaned = query
		.trim()
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, ' ')
		.trim();
	if (!cleaned) return null;
	// Course subject codes have at least two letters ("CMSC 21", "HK 12").
	// Do not split identifiers like "E2E" into a fake subject + number ("E 2E").
	const match = /^([A-Z]{2,10})(?:\s*([0-9][0-9A-Z\s]*))?$/.exec(cleaned);
	if (!match) return cleaned.slice(0, 24);
	const letters = match[1];
	const rest = (match[2] ?? '').replace(/\s+/g, '');
	return (rest ? `${letters} ${rest}` : letters).slice(0, 24);
}

/** Lower-case alphanumeric form for comparing course codes ("CMSC 21" -> "cmsc21"). */
export function compactCourseCode(value: string): string {
	return String(value ?? '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '');
}

function courseParts(value: string): { letters: string; rest: string } {
	const compacted = compactCourseCode(value);
	const match = /^([a-z]*)(.*)$/.exec(compacted);
	return { letters: match?.[1] ?? '', rest: match?.[2] ?? '' };
}

/** Optimal-string-alignment Damerau-Levenshtein distance (adjacent swap = 1 edit). */
export function damerauLevenshtein(a: string, b: string): number {
	const m = a.length;
	const n = b.length;
	if (m === 0) return n;
	if (n === 0) return m;
	const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
	for (let i = 0; i <= m; i++) d[i][0] = i;
	for (let j = 0; j <= n; j++) d[0][j] = j;
	for (let i = 1; i <= m; i++) {
		for (let j = 1; j <= n; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				best = Math.min(best, d[i - 2][j - 2] + 1);
			}
			d[i][j] = best;
		}
	}
	return d[m][n];
}

/**
 * Edit distance for a likely typo ("CMCS 21" -> "CMSC 21"), or null when the
 * code is too different. The numeric part must match so "CMSC 21" never
 * suggests the valid but different "CMSC 12"; when the query has no number
 * yet, the letter prefix is compared.
 */
export function fuzzyCourseDistance(query: string, code: string): number | null {
	const q = courseParts(normalizeCoursePrefix(query) ?? query);
	const c = courseParts(code);
	if (!q.letters || !c.letters) return null;
	// A different number is a different course (CMSC 21 vs CMSC 12); allow the
	// exact same number or a prefix while the user is still typing digits.
	if (q.rest && q.rest !== c.rest && !c.rest.startsWith(q.rest)) return null;
	const a = q.letters;
	const b = c.letters;
	if (b === a || b.startsWith(a)) return 0;
	const shortest = Math.min(a.length, b.length);
	const threshold = shortest >= 8 ? 2 : shortest >= 4 ? 1 : 0;
	const distance = damerauLevenshtein(a, b);
	return distance <= threshold ? distance : null;
}

/** True when a course code matches the query by exact/prefix or a clean typo. */
export function courseMatchesQuery(query: string, code: string | null | undefined): boolean {
	if (!code) return false;
	const wanted = normalizeCoursePrefix(query);
	const compactWanted = compactCourseCode(wanted ?? query);
	const compactCode = compactCourseCode(code);
	if (!compactWanted || !compactCode) return false;
	if (compactCode.startsWith(compactWanted)) return true;
	return fuzzyCourseDistance(wanted ?? query, code) !== null;
}

/**
 * Pick the course codes a query refers to: exact then prefix matches, and only
 * when nothing starts with the query, close typo matches such as "CMCS 21".
 */
export function resolveCourseCodes(query: string, codes: string[], limit = 8): string[] {
	const wanted = normalizeCoursePrefix(query);
	if (!wanted) return [];
	const compactWanted = compactCourseCode(wanted);
	const unique = new Map<string, string>();
	for (const raw of codes) {
		const code = String(raw ?? '').trim();
		if (!code) continue;
		const key = compactCourseCode(code);
		if (key && !unique.has(key)) unique.set(key, code);
	}
	const all = [...unique.values()];
	const exact = all.filter((code) => compactCourseCode(code) === compactWanted);
	const prefix = all
		.filter(
			(code) =>
				compactCourseCode(code).startsWith(compactWanted) &&
				compactCourseCode(code) !== compactWanted
		)
		.sort(
			(a, b) =>
				compactCourseCode(a).length - compactCourseCode(b).length ||
				a.localeCompare(b, undefined, { numeric: true })
		);
	if (exact.length || prefix.length) return [...exact, ...prefix].slice(0, limit);
	const entries = all
		.map((code) => ({ code, distance: fuzzyCourseDistance(wanted, code) }))
		.filter((entry): entry is { code: string; distance: number } => entry.distance !== null);
	const wantedRest = courseParts(wanted).rest;
	const exactRest = wantedRest
		? entries.filter((entry) => courseParts(entry.code).rest === wantedRest)
		: entries;
	const pool = exactRest.length ? exactRest : entries;
	return pool
		.sort(
			(a, b) =>
				a.distance - b.distance ||
				compactCourseCode(a.code).length - compactCourseCode(b.code).length ||
				a.code.localeCompare(b.code, undefined, { numeric: true })
		)
		.slice(0, limit)
		.map((entry) => entry.code);
}

type ClassRow = {
	id: number;
	courseCode: string | null;
	section: string | null;
	type: string | null;
	schedule: string[] | null;
	roomId: number | null;
	roomCode: string | null;
};

/** Sections of the course the query names. Sections of exactly that course hide longer codes it prefixes. */
export function classSuggestions(course: string, rows: ClassRow[]) {
	const wanted = compactCourseCode(course);
	const exact = rows.filter((row) => compactCourseCode(row.courseCode ?? '') === wanted);
	const prefix = exact.length
		? []
		: rows.filter((row) => wanted && compactCourseCode(row.courseCode ?? '').startsWith(wanted));
	const fuzzy =
		exact.length || prefix.length
			? []
			: rows.filter((row) => courseMatchesQuery(course, row.courseCode));
	const chosen = exact.length ? exact : prefix.length ? prefix : fuzzy.length ? fuzzy : rows;
	return chosen.map((row) => ({
		id: row.id,
		value: [row.courseCode, row.section].filter(Boolean).join(' '),
		roomId: row.roomId,
		courseCode: row.courseCode ?? '',
		secondary:
			[row.roomCode ?? noRoomNeededLabel(row.type) ?? 'No room listed', row.schedule?.[0]]
				.filter(Boolean)
				.join(', ') || null
	}));
}

/** "PSLH 1" gives "PSLH". Null when the query has no trailing number or nothing would be left. */
export function closeMatchQuery(query: string): string | null {
	const stem = query.trim().replace(/[\s-]*\d+[a-z]?$/i, '');
	return stem.length >= 2 && stem !== query.trim() ? stem : null;
}

export function buildEntitySuggestions(
	searchString: string,
	data: {
		loaded: boolean;
		filteredBuildings: Building[];
		filteredDorms: DormData[];
		colleges: { collegeName: string }[];
		divisions: { divisionName: string }[];
		events: EventData[];
		organizations: OrgData[];
		places: PlaceData[];
	}
): Suggestion[] {
	const needle = searchString.trim().toLowerCase();
	if (needle === '' || !data.loaded) return [];

	const suggestions = [
		...takeMatches(
			data.filteredBuildings,
			({ buildingName }) => buildingName.toLowerCase().includes(needle),
			(b) => ({ value: b.buildingName, category: 'building', building: b })
		),
		...takeMatches(
			data.colleges,
			({ collegeName }) => collegeName.toLowerCase().includes(needle),
			({ collegeName }) => ({ value: collegeName, category: 'college' })
		),
		...takeMatches(
			data.divisions,
			({ divisionName }) => divisionName.toLowerCase().includes(needle),
			({ divisionName }) => ({ value: divisionName, category: 'division' })
		),
		...takeMatches(
			data.filteredDorms,
			({ dormName, shortName }) =>
				dormName.toLowerCase().includes(needle) ||
				Boolean(shortName?.toLowerCase().includes(needle)),
			({ dormName, id }) => ({
				value: dormName,
				category: 'dorm',
				entityId: id
			})
		),
		...takeMatches(
			data.events,
			({ title, description }) =>
				title.toLowerCase().includes(needle) ||
				Boolean(description?.toLowerCase().includes(needle)),
			(e) => ({
				value: e.title,
				category: 'event',
				eventSlug: e.slug,
				event: e
			})
		),
		...takeMatches(
			data.organizations,
			({ name, description }) =>
				name.toLowerCase().includes(needle) || Boolean(description?.toLowerCase().includes(needle)),
			({ name, id }) => ({
				value: name,
				category: 'organization',
				entityId: id
			})
		),
		...takeMatches(
			data.places,
			({ name, description }) =>
				name.toLowerCase().includes(needle) || Boolean(description?.toLowerCase().includes(needle)),
			({ name, id }) => ({ value: name, category: 'place', entityId: id })
		)
	];

	return suggestions
		.sort(({ value: a }, { value: b }) => a.toLowerCase().localeCompare(b.toLowerCase()))
		.slice(0, MAX_SUGGESTIONS);
}
