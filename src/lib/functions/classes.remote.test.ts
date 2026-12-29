import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

const database = vi.hoisted(() => ({
	current: undefined as ReturnType<typeof drizzle> | undefined
}));

// Execute the actual remote handler against an isolated PostgreSQL engine.
vi.mock('$app/server', () => ({
	query: (_schema: unknown, handler: object) => Object.assign(handler, { __: { type: 'query' } })
}));
vi.mock('#lib/utils/db.js', () => ({
	get db() {
		return database.current;
	}
}));
vi.mock('#lib/services/probable-location.js', () => ({
	attachProbableLocations: vi.fn()
}));

import { getClassesByRoomId } from './classes.remote';

let pg: PGlite;
beforeAll(async () => {
	pg = new PGlite();
	database.current = drizzle(pg);
	await pg.exec(`
		CREATE TABLE rooms (id integer PRIMARY KEY, room_code text, directions text);
		CREATE TABLE classes (
			id integer PRIMARY KEY, term_id integer, course_code varchar(16),
			course_title text, section varchar(16), type varchar(12), schedule text[],
			room_id integer REFERENCES rooms(id), instructor_initials text
		);
		INSERT INTO rooms VALUES (1, 'LEC HALL', 'North gate'), (2, 'LAB ROOM', 'South gate'), (3, 'OTHER', null);
		INSERT INTO classes (id, term_id, course_code, section, type, room_id) VALUES
			(1, 1251, 'CMSC 101', 'A', 'LEC', 1),
			(2, 1251, 'CMSC 101', 'A', 'LAB', 2),
			(3, 1251, 'CMSC 101', 'A', 'SEM', 3),
			(4, 1252, 'CMSC 101', 'A', 'LAB', 2),
			(5, 1251, 'CMSC 101', 'B', 'LAB', 2),
			(6, 1251, 'MATH 101', 'A', 'LAB', 2),
			(7, 1251, 'CMSC 102', 'C', 'LEC', 1),
			(8, 1251, null, 'A', 'LEC', 1),
			(9, 1251, null, 'A', 'LAB', 2),
			(10, 1251, 'CMSC 103', '', 'LEC', 1),
			(11, 1251, 'CMSC 103', '', 'LAB', 2),
			(12, 1251, 'CMSC 101', 'A', 'LAB', 1),
			(13, 1251, 'CMSC 104', null, 'LEC', 1),
			(14, 1251, 'CMSC 104', null, 'LAB', 2),
			(15, 1251, 'CMSC 105', '  ', 'LEC', 1),
			(16, 1251, 'CMSC 105', '  ', 'LAB', 2);
	`);
}, 30_000);

afterAll(async () => {
	await pg?.close();
});

describe('getClassesByRoomId', () => {
	test('returns all rows of an offering even across rooms, without duplicates', async () => {
		const rows = await getClassesByRoomId({ termId: 1251, roomId: 1 });
		expect(rows.map((row) => row.id).sort((a, b) => a - b)).toEqual([
			1, 2, 3, 7, 8, 10, 12, 13, 15
		]);
		expect(rows.find((row) => row.id === 2)?.roomCode).toBe('LAB ROOM');
	});

	test('does not pair another term or section or unknown offering keys', async () => {
		const rows = await getClassesByRoomId({ termId: 1251, roomId: 1 });
		for (const id of [4, 5, 6, 9, 11, 14, 16]) {
			expect(rows.some((row) => row.id === id)).toBe(false);
		}
	});

	test('also includes a lecture in another room when opening its lab room', async () => {
		const rows = await getClassesByRoomId({ termId: 1251, roomId: 2 });
		expect(rows.map((row) => row.id)).toContain(1);
		expect(rows.find((row) => row.id === 1)?.roomCode).toBe('LEC HALL');
		expect(rows.map((row) => row.id)).not.toContain(7);
	});

	test('returns no offerings for a room with no classes in that term', async () => {
		expect(await getClassesByRoomId({ termId: 1252, roomId: 1 })).toEqual([]);
	});
});
