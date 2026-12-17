import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'bun:test';
import { drizzle } from 'drizzle-orm/pglite';
import { GROUPS, countRefs, mergeGroup } from './merge-copeland-rooms';

const DDL = `
CREATE TABLE rooms (id int PRIMARY KEY, room_code text NOT NULL, full_name text, description text,
  directions text, building_id int, image_url text, category text, version int DEFAULT 1,
  updated_at timestamp DEFAULT now());
CREATE TABLE classes (id serial PRIMARY KEY, room_id int);
CREATE TABLE final_exams (id serial PRIMARY KEY, room_id int);
CREATE TABLE organizations (id serial PRIMARY KEY, room_id int);
CREATE TABLE room_positions (id serial PRIMARY KEY, room_id int NOT NULL, updated_at timestamp DEFAULT now());
CREATE TABLE aliases (id serial PRIMARY KEY, alias text, normalized_alias text, target_type text,
  target_id int, source text, confidence text,
  UNIQUE (normalized_alias, target_type, target_id));
CREATE TABLE edit_proposals (id serial PRIMARY KEY, entity_type text, entity_id int);
CREATE TABLE editor_history (id serial PRIMARY KEY, entity_type text, entity_id int);
`;

async function seed() {
	const client = new PGlite();
	await client.exec(DDL);
	for (const g of GROUPS) {
		await client.query(
			'INSERT INTO rooms (id, room_code, building_id, directions) VALUES ($1,$2,32,$3)',
			[g.keepId, g.keepCode, null]
		);
		await client.query(
			'INSERT INTO rooms (id, room_code, building_id, directions) VALUES ($1,$2,32,$3)',
			[g.dropId, g.dropCode, `from ${g.dropCode}`]
		);
		for (const [id, n] of [
			[g.keepId, 3],
			[g.dropId, 2]
		]) {
			for (let i = 0; i < n; i++) {
				await client.query('INSERT INTO classes (room_id) VALUES ($1)', [id]);
			}
		}
		await client.query('INSERT INTO final_exams (room_id) VALUES ($1)', [g.dropId]);
		await client.query('INSERT INTO room_positions (room_id) VALUES ($1)', [g.dropId]);
		await client.query("INSERT INTO edit_proposals (entity_type, entity_id) VALUES ('room', $1)", [
			g.dropId
		]);
	}
	// Untouched Copeland room that must survive.
	await client.query(
		"INSERT INTO rooms (id, room_code, building_id) VALUES (999, 'LR3-EB GYM', 32)"
	);
	await client.query('INSERT INTO classes (room_id) VALUES (999)');
	return { client, db: drizzle(client) };
}

describe('mergeGroup', () => {
	it('moves every reference to the kept room and loses none', async () => {
		const { client, db } = await seed();
		const all = GROUPS.flatMap((g) => [g.keepId, g.dropId]);
		const before = await countRefs(db as never, all);
		await db.transaction(async (tx) => {
			for (const g of GROUPS) await mergeGroup(tx as never, g);
		});
		const after = await countRefs(
			db as never,
			GROUPS.map((g) => g.keepId)
		);
		expect(after.classes).toBe(before.classes);
		expect(after.final_exams).toBe(before.final_exams);

		const rooms = await client.query<{ id: number }>('SELECT id FROM rooms ORDER BY id');
		expect(rooms.rows.map((r) => r.id)).toEqual(
			[...GROUPS.map((g) => g.keepId), 999].sort((a, b) => a - b)
		);
		const lr2a = await client.query<{ full_name: string; directions: string; version: number }>(
			'SELECT full_name, directions, version FROM rooms WHERE id = 420'
		);
		expect(lr2a.rows[0]).toEqual({
			full_name: 'Lecture Room 2A',
			directions: 'from LECTURE ROOM 2A',
			version: 2
		});
		const alias = await client.query(
			"SELECT 1 FROM aliases WHERE target_id = 420 AND normalized_alias = 'lectureroom2a'"
		);
		expect(alias.rows.length).toBe(1);
		const other = await countRefs(db as never, [999]);
		expect(other.classes).toBe(1);
	});

	it('refuses a room whose code drifted', async () => {
		const { client, db } = await seed();
		await client.query("UPDATE rooms SET room_code = 'RENAMED' WHERE id = 785");
		await expect(db.transaction((tx) => mergeGroup(tx as never, GROUPS[0]))).rejects.toThrow(
			/re-audit/
		);
	});
});
