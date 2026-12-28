import { query } from '$app/server';
import { resolveFuzzyCourseCodes } from '#lib/server/course-resolve.js';
import { lower } from '#lib/server/db/index.js';
import {
	aliasesTable,
	buildingsTable,
	classesTable,
	collegesTable,
	divisionsTable,
	dormsTable,
	eventsTable,
	organizationsTable,
	placesTable,
	roomsTable
} from '#lib/server/db/schema.js';
import { db } from '#lib/utils/db.js';
import { escapeLikePattern } from '#lib/utils/like-escape.js';
import { normalizeCoursePrefix } from '#lib/utils/search-suggestions.js';
import { normalizeAlias } from '#lib/utils/site.js';
import type { EntityType } from '#lib/utils/types.d.ts';
import { and, eq, ilike, inArray, like, sql } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/pg-core';
import * as v from 'valibot';

/** Search suggestions across buildings, rooms, dorms, organizations, places and aliases. */
export const getUnionSuggestions = query(
	v.pipe(v.string(), v.toLowerCase(), v.trim()),
	async (query) => {
		const alias = normalizeAlias(query);
		// buildings
		query = escapeLikePattern(query);
		const buildings = db
			.select({
				name: buildingsTable.buildingName,
				id: buildingsTable.id,
				type: sql<EntityType>`'building'`
			})
			.from(buildingsTable)
			.where(like(lower(buildingsTable.buildingName), `%${query}%`))
			.limit(3);
		const colleges = db
			.select({
				name: collegesTable.collegeName,
				id: collegesTable.id,
				type: sql<EntityType>`'college'`
			})
			.from(collegesTable)
			.where(like(lower(collegesTable.collegeName), `%${query}%`))
			.limit(3);
		const divisions = db
			.select({
				name: divisionsTable.divisionName,
				id: divisionsTable.id,
				type: sql<EntityType>`'division'`
			})
			.from(divisionsTable)
			.where(like(lower(divisionsTable.divisionName), `%${query}%`))
			.limit(3);
		const dorms = db
			.select({
				name: dormsTable.dormName,
				id: dormsTable.id,
				type: sql<EntityType>`'dorm'`
			})
			.from(dormsTable)
			.where(like(lower(dormsTable.dormName), `%${query}%`))
			.limit(3);
		const events = db
			.select({
				name: eventsTable.title,
				id: eventsTable.id,
				type: sql<EntityType>`'event'`
			})
			.from(eventsTable)
			.where(like(lower(eventsTable.title), `%${query}%`))
			.limit(3);
		const orgs = db
			.select({
				name: organizationsTable.name,
				id: organizationsTable.id,
				type: sql<EntityType>`'organization'`
			})
			.from(organizationsTable)
			.where(like(lower(organizationsTable.name), `%${query}%`))
			.limit(3);
		const places = db
			.select({
				name: placesTable.name,
				id: placesTable.id,
				type: sql<EntityType>`'place'`
			})
			.from(placesTable)
			.where(like(lower(placesTable.name), `%${query}%`))
			.limit(3);
		const rooms = db
			.select({
				name: roomsTable.code,
				id: roomsTable.id,
				type: sql<EntityType>`'room'`
			})
			.from(roomsTable)
			.where(like(lower(roomsTable.code), `%${query}%`))
			.limit(3);

		const aliases = db
			.select({
				name: aliasesTable.alias,
				id: aliasesTable.targetId,
				type: sql<EntityType>`${aliasesTable.targetType}`
			})
			.from(aliasesTable)
			.where(like(aliasesTable.normalizedAlias, `${alias || '\0'}%`))
			.limit(3);

		const results = await unionAll(
			buildings,
			colleges,
			divisions,
			dorms,
			events,
			orgs,
			places,
			rooms,
			aliases
		);

		const seen = new Set<string>();
		return results.filter(
			({ type, id }) => !seen.has(`${type}:${id}`) && seen.add(`${type}:${id}`)
		);
	}
);

/** A few sections of the courses whose code starts with the query. */
export const getClassSuggestions = query(
	v.object({
		termId: v.pipe(v.number(), v.integer()),
		course: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(24))
	}),
	async ({ termId, course }) => {
		const wanted = normalizeCoursePrefix(course);
		if (!wanted) return [];
		const selectClass = () =>
			db
				.select({
					id: classesTable.id,
					courseCode: classesTable.courseCode,
					section: classesTable.section,
					type: classesTable.type,
					schedule: classesTable.schedule,
					roomId: classesTable.roomId,
					roomCode: roomsTable.code
				})
				.from(classesTable)
				.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId));
		let rows = await selectClass()
			.where(
				and(
					eq(classesTable.termId, termId),
					ilike(classesTable.courseCode, `${escapeLikePattern(wanted)}%`)
				)
			)
			.orderBy(classesTable.courseCode, classesTable.section)
			.limit(5);
		if (rows.length === 0) {
			const codes = await resolveFuzzyCourseCodes(termId, wanted);
			if (codes.length > 0) {
				rows = await selectClass()
					.where(and(eq(classesTable.termId, termId), inArray(classesTable.courseCode, codes)))
					.orderBy(classesTable.courseCode, classesTable.section)
					.limit(5);
			}
		}
		return rows;
	}
);
