import { query } from '$app/server';
import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { classesTable, roomsTable } from '#lib/server/db/schema.js';
import { db } from '#lib/utils/db.js';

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

/** Every class row for one term, for the randomized schedule builder. */
export const getSchedulerClasses = query(v.pipe(v.number(), v.integer()), async (termId) =>
	db
		.select(classFields)
		.from(classesTable)
		.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
		.where(eq(classesTable.termId, termId))
		.orderBy(classesTable.courseCode, classesTable.section, classesTable.id)
);
