import { extractClassRows, normalizeAmisClass } from '#lib/amis/normalize-class.js';
import type { NormalizedAmisClass } from '#lib/amis/types.js';
import type { ClassMapValue } from '#lib/utils/types.js';
import { courseMatchesQuery, normalizeCoursePrefix } from '#lib/utils/search-suggestions.js';

export type LiveClasses = { termId: number; rows: NormalizedAmisClass[] };

/** Rows from the AMIS page's own session, for one term. */
export function parseLiveClasses(termId: number, payload: unknown): LiveClasses | null {
	const rows = extractClassRows(payload)
		.map((row) => normalizeAmisClass(row, termId))
		.filter((row): row is NormalizedAmisClass => row?.termId === termId);
	return rows.length > 0 ? { termId, rows } : null;
}

const sectionKey = (code: string | null, section: string | null, type: string | null) =>
	`${code ?? ''}::${section ?? ''}::${type ?? ''}`.toUpperCase();

/** AMIS decides which sections exist and when they meet, the database adds rooms. */
export function overlayLive(live: LiveClasses, prefix: string, dbRows: ClassMapValue[]) {
	const byKey = new Map(
		dbRows.map((row) => [sectionKey(row.courseCode, row.section, row.type), row])
	);
	const query = normalizeCoursePrefix(prefix) ?? prefix.trim().toUpperCase();
	const out: ClassMapValue[] = [];
	live.rows.forEach((row, index) => {
		if (!courseMatchesQuery(query, row.courseCode)) return;
		const db = byKey.get(sectionKey(row.courseCode, row.section, row.type));
		out.push({
			...(db ?? { id: -(index + 1), roomCode: row.facilityCode, roomId: null, directions: null }),
			courseCode: row.courseCode,
			section: row.section,
			type: row.type,
			courseTitle: row.courseTitle,
			schedule: row.schedule.length > 0 ? row.schedule : null,
			termId: live.termId
		});
	});
	return out;
}
