import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { expect, test, vi } from 'vitest';

let where: SQL | undefined;
vi.mock('#lib/server/db/index.js', () => {
	const chain = {
		select: () => chain,
		from: () => chain,
		leftJoin: () => chain,
		where: (condition: SQL) => {
			where = condition;
			return chain;
		},
		orderBy: () => chain,
		limit: async () => []
	};
	return { db: chain };
});
vi.mock('#lib/services/probable-location.js', () => ({ attachProbableLocations: async () => {} }));

const { GET } = await import('./+server');

async function likePattern(courseCode: string) {
	const url = new URL('https://room.test/api/classes');
	url.searchParams.set('course_code', courseCode);
	await GET({ request: new Request(url), url, setHeaders: () => {} } as never);
	return new PgDialect().sqlToQuery(where as SQL).params;
}

test('course_code matches as a plain prefix', async () => {
	expect(await likePattern('cmsc 12')).toEqual(['CMSC 12%']);
});

test('course_code treats % and _ as text, not wildcards', async () => {
	expect(await likePattern('%')).toEqual(['\\%%']);
	expect(await likePattern('CMSC_1')).toEqual(['CMSC\\_1%']);
});
