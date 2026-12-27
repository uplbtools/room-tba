import { and, asc, eq, ilike, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { decodeClassCursor, encodeClassCursor } from '#lib/api/class-cursor.js';
import { json } from '#lib/api/json.js';
import { clampLimitParam, paginationErrorResponse } from '#lib/api/pagination.js';
import { checkRateLimit, clientIp, rateLimitResponse } from '#lib/api/rate-limit.js';
import { db } from '#lib/server/db/index.js';
import { classesTable, roomsTable } from '#lib/server/db/schema.js';
import { attachProbableLocations } from '#lib/services/probable-location.js';
import { escapeLikePattern } from '#lib/utils/like-escape.js';
import type { ClassMapValue } from '#lib/utils/types.js';
import type { RequestHandler } from './$types';

const Query = v.object({
	room_code: v.optional(v.string()),
	course_code: v.optional(v.string()),
	term_id: v.fallback(
		v.optional(v.pipe(v.string(), v.nonEmpty(), v.transform(Number), v.finite())),
		undefined
	)
});

const select = {
	id: classesTable.id,
	termId: classesTable.termId,
	roomId: classesTable.roomId,
	courseCode: classesTable.courseCode,
	roomCode: roomsTable.code,
	section: classesTable.section,
	type: classesTable.type,
	schedule: classesTable.schedule,
	directions: roomsTable.directions,
	courseTitle: classesTable.courseTitle
};

const courseCodeKey = sql`coalesce(${classesTable.courseCode}, '')`;
const sectionKey = sql`coalesce(${classesTable.section}, '')`;

export const GET: RequestHandler = async ({ request, url, setHeaders }) => {
	const limited = checkRateLimit(`read:classes:${clientIp(request)}`, 300, 60_000);
	if (!limited.allowed) return rateLimitResponse(limited.resetAt);

	const { room_code, course_code, term_id } = v.parse(Query, Object.fromEntries(url.searchParams));
	const termFilter = term_id === undefined ? undefined : eq(classesTable.termId, term_id);
	const cache = () =>
		setHeaders({ 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' });

	if (room_code) {
		const data = await db
			.select(select)
			.from(classesTable)
			.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
			.where(and(eq(roomsTable.code, room_code), termFilter));
		cache();
		return json(data);
	}

	if (url.searchParams.has('offset')) {
		return paginationErrorResponse(
			'offset is no longer supported; page with cursor instead (#412)'
		);
	}
	const limit = clampLimitParam(url.searchParams.get('limit'), { defaultValue: 25, max: 100 });
	if (!limit.ok) return paginationErrorResponse(limit.error);

	const cursorRaw = url.searchParams.get('cursor');
	const cursor = cursorRaw ? decodeClassCursor(cursorRaw) : undefined;
	if (cursorRaw && !cursor) {
		return paginationErrorResponse('cursor is not a valid pagination token');
	}

	const prefix = course_code?.trim();
	const rows = await db
		.select(select)
		.from(classesTable)
		.leftJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
		.where(
			and(
				termFilter,
				prefix
					? ilike(classesTable.courseCode, `${escapeLikePattern(prefix.toUpperCase())}%`)
					: undefined,
				cursor
					? sql`(${courseCodeKey}, ${sectionKey}, ${classesTable.id}) > (${cursor.courseCode}, ${cursor.section}, ${cursor.id})`
					: undefined
			)
		)
		.orderBy(asc(courseCodeKey), asc(sectionKey), asc(classesTable.id))
		.limit(limit.value + 1);

	const hasMore = rows.length > limit.value;
	const page: ClassMapValue[] = hasMore ? rows.slice(0, limit.value) : rows;
	await attachProbableLocations(page);
	const last = page.at(-1);
	const nextCursor =
		hasMore && last
			? encodeClassCursor({
					courseCode: last.courseCode ?? '',
					section: last.section ?? '',
					id: last.id
				})
			: null;
	cache();
	return json({ rows: page, nextCursor, hasMore });
};
