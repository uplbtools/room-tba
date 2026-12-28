import { query } from '$app/server';
import { resolveFuzzyCourseCodes } from '#lib/server/course-resolve.js';
import { classesTable, roomsTable } from '#lib/server/db/schema.js';
import { attachProbableLocations } from '#lib/services/probable-location.js';
import { db } from '#lib/utils/db.js';
import { escapeLikePattern } from '#lib/utils/like-escape.js';
import { normalizeCoursePrefix } from '#lib/utils/search-suggestions.js';
import { and, eq, ilike, inArray, isNotNull, type SQL } from 'drizzle-orm';
import * as v from 'valibot';

const classFields = {
	id: classesTable.id,
	termId: classesTable.termId,
	courseCode: classesTable.courseCode,
	courseTitle: classesTable.courseTitle,
	section: classesTable.section,
	type: classesTable.type,
	schedule: classesTable.schedule,
	roomId: classesTable.roomId,
	roomCode: roomsTable.code,
	directions: roomsTable.directions,
	instructorInitials: classesTable.instructorInitials
};

/** Classes in a term whose course code starts with the given text. */
export const getClassesByCourseCode = query(
	v.object({
		termId: v.pipe(v.number(), v.integer()),
		courseCode: v.pipe(v.string(), v.trim(), v.minLength(1))
	}),
	async ({ termId, courseCode }) => {
		const wanted = normalizeCoursePrefix(courseCode);
		if (!wanted) return [];
		const load = async (courseFilter: SQL) => {
			const rows = await db
				.select(classFields)
				.from(classesTable)
				.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
				.where(and(eq(classesTable.termId, termId), courseFilter))
				.orderBy(classesTable.courseCode, classesTable.section)
				.limit(2000);
			return rows;
		};
		let rows = await load(ilike(classesTable.courseCode, `${escapeLikePattern(wanted)}%`));
		if (rows.length === 0) {
			const codes = await resolveFuzzyCourseCodes(termId, wanted);
			if (codes.length > 0) rows = await load(inArray(classesTable.courseCode, codes));
		}
		await attachProbableLocations(rows);
		return rows;
	}
);

/** Classes held in one room in a term. */
export const getClassesByRoomId = query(
	v.object({
		termId: v.pipe(v.number(), v.integer()),
		roomId: v.pipe(v.number(), v.integer())
	}),
	async ({ termId, roomId }) => {
		return db
			.select(classFields)
			.from(classesTable)
			.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
			.where(and(eq(classesTable.termId, termId), eq(classesTable.roomId, roomId)))
			.orderBy(classesTable.courseCode, classesTable.section);
	}
);

/** Ids of the buildings that host classes in a term. */
export const getBuildingIdsWithClasses = query(v.pipe(v.number(), v.integer()), async (termId) => {
	const rows = await db
		.selectDistinct({ buildingId: roomsTable.buildingId })
		.from(classesTable)
		.innerJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
		.where(and(eq(classesTable.termId, termId), isNotNull(roomsTable.buildingId)));
	return rows.map((row) => row.buildingId as number);
});
