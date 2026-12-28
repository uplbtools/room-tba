import { classesTable } from '#lib/server/db/schema.js';
import { db } from '#lib/utils/db.js';
import { normalizeCoursePrefix, resolveCourseCodes } from '#lib/utils/search-suggestions.js';
import { eq } from 'drizzle-orm';

/**
 * Course codes in a term that a typo query likely means ("CMCS 21" -> "CMSC
 * 21"). Only called when the normal prefix lookup found nothing.
 */
export async function resolveFuzzyCourseCodes(termId: number | null | undefined, query: string) {
	const wanted = normalizeCoursePrefix(query);
	if (!wanted) return [];
	const rows = await db
		.selectDistinct({ courseCode: classesTable.courseCode })
		.from(classesTable)
		.where(termId == null ? undefined : eq(classesTable.termId, termId));
	const codes = rows
		.map((row) => row.courseCode)
		.filter((code): code is string => Boolean(code?.trim()));
	return resolveCourseCodes(wanted, codes);
}
