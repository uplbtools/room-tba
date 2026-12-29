import { query } from '$app/server';
import { classesTable, roomsTable } from '#lib/server/db/schema.js';
import { attachProbableLocations } from '#lib/services/probable-location.js';
import { db } from '#lib/utils/db.js';
import { escapeLikePattern } from '#lib/utils/like-escape.js';
import { and, eq, exists, ilike, isNotNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
		const rows = await db
			.select(classFields)
			.from(classesTable)
			.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
			.where(
				and(
					eq(classesTable.termId, termId),
					ilike(classesTable.courseCode, `${escapeLikePattern(courseCode)}%`)
				)
			)
			.orderBy(classesTable.courseCode, classesTable.section)
			.limit(2000);
		await attachProbableLocations(rows);
		return rows;
	}
);

/** Classes held in one room, including linked offering rows in other rooms. */
export const getClassesByRoomId = query(
	v.object({
		termId: v.pipe(v.number(), v.integer()),
		roomId: v.pipe(v.number(), v.integer())
	}),
	async ({ termId, roomId }) => {
		const localClass = alias(classesTable, 'local_class');
		// Match complete offering keys only. Missing course or section cannot
		// establish a relationship to a class in another room.
		const sameOfferingInRoom = db
			.select({ id: localClass.id })
			.from(localClass)
			.where(
				and(
					eq(localClass.termId, termId),
					eq(localClass.roomId, roomId),
					eq(localClass.courseCode, classesTable.courseCode),
					eq(localClass.section, classesTable.section),
					sql`trim(${localClass.courseCode}) <> ''`,
					sql`trim(${localClass.section}) <> ''`
				)
			);
		return db
			.select(classFields)
			.from(classesTable)
			.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
			.where(
				and(
					eq(classesTable.termId, termId),
					or(eq(classesTable.roomId, roomId), exists(sameOfferingInRoom))
				)
			)
			.orderBy(classesTable.courseCode, classesTable.section, classesTable.id);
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
