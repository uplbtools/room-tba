import { readFile } from 'node:fs/promises';
import { describe, expect, test, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
	buildingsTable,
	roomsTable,
	editProposalsTable,
	editorHistoryTable,
	contributionsTable
} from '#lib/server/db/schema.js';

const fixture = await vi.hoisted(async () => {
	const { PGlite } = await import('@electric-sql/pglite');
	const { drizzle } = await import('drizzle-orm/pglite');
	const client = new PGlite();
	return { client, db: drizzle(client) };
});

vi.mock('#lib/utils/db.js', () => ({ db: fixture.db }));
vi.mock('$app/env/private', () => ({ R2_PUBLIC_URL: '', ADMIN_SESSION_SECRET: 'fixture-only' }));
const { approveProposal } = await import('./proposal-action');

const reviewer = {
	id: 1,
	username: 'fixture',
	displayName: 'Fixture Reviewer',
	role: 'editor' as const
};

beforeAll(async () => {
	vi.stubEnv('ISR_BYPASS_TOKEN', '');
	const migration = await readFile(
		new URL('../../server/db/20261011145424_thin_venom/migration.sql', import.meta.url),
		'utf8'
	);
	await fixture.client.exec(migration);
	await fixture.client.exec(
		await readFile(
			new URL('../../server/db/20261210140000_room_description/migration.sql', import.meta.url),
			'utf8'
		)
	);
}, 30_000);
afterAll(async () => {
	await fixture.client.close();
	vi.unstubAllEnvs();
});
beforeEach(async () => {
	await fixture.client.exec(
		'TRUNCATE TABLE contributions, edit_proposals, editor_history, rooms, buildings RESTART IDENTITY CASCADE'
	);
});

async function building(name: string, lat: number, lon: number) {
	const [row] = await fixture.db
		.insert(buildingsTable)
		.values({ buildingName: name, lat, lon, directions: '' })
		.returning();
	return row.id;
}
async function proposal(
	entityType: 'create_room' | 'create_building',
	proposedPatch: Record<string, unknown>
) {
	const [row] = await fixture.db
		.insert(editProposalsTable)
		.values({
			entityType,
			entityId: 0,
			baseVersion: 0,
			proposedPatch,
			submitterName: 'Fixture Student'
		})
		.returning();
	return row.id;
}

async function expectStillPending(id: number) {
	const [row] = await fixture.db
		.select()
		.from(editProposalsTable)
		.where(eq(editProposalsTable.id, id));
	expect(row.status).toBe('pending');
	expect(row.reviewedAt).toBeNull();
	expect(row.reviewedBy).toBeNull();
}

describe('duplicate creation during proposal review (local database)', () => {
	test('same room code within one building is refused, but another building may reuse it', async () => {
		const firstBuilding = await building('Fixture Hall A', 10, 20);
		const secondBuilding = await building('Fixture Hall B', 11, 21);
		const first = await proposal('create_room', { roomCode: 'A-101', buildingId: firstBuilding });
		const duplicate = await proposal('create_room', {
			roomCode: ' a 101 ',
			buildingId: firstBuilding
		});
		const legitimate = await proposal('create_room', {
			roomCode: 'A-101',
			buildingId: secondBuilding
		});
		await approveProposal(first, reviewer);
		await expect(approveProposal(duplicate, reviewer)).rejects.toMatchObject({ status: 409 });
		await expectStillPending(duplicate);
		await approveProposal(legitimate, reviewer);
		const rooms = await fixture.db.select().from(roomsTable);
		expect(rooms).toHaveLength(2);
		expect(rooms.map((room) => room.buildingId).sort()).toEqual([firstBuilding, secondBuilding]);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(2);
	});

	test('same normalized building name at the same coordinates is refused, not same name elsewhere', async () => {
		const first = await proposal('create_building', {
			buildingName: 'Fixture Hall',
			lat: 10,
			lon: 20
		});
		const duplicate = await proposal('create_building', {
			buildingName: ' fixture-hall ',
			lat: 10,
			lon: 20
		});
		const elsewhere = await proposal('create_building', {
			buildingName: 'Fixture Hall',
			lat: 11,
			lon: 21
		});
		const sameSite = await proposal('create_building', {
			buildingName: 'Distinct Fixture Hall',
			lat: 10,
			lon: 20
		});
		await approveProposal(first, reviewer);
		await expect(approveProposal(duplicate, reviewer)).rejects.toMatchObject({ status: 409 });
		await expectStillPending(duplicate);
		await approveProposal(elsewhere, reviewer);
		await approveProposal(sameSite, reviewer);
		expect(await fixture.db.select().from(buildingsTable)).toHaveLength(3);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(3);
	});

	test('a duplicate needing changes keeps its review note and does not gain credit', async () => {
		const target = await building('Fixture Hall', 10, 20);
		const first = await proposal('create_room', { roomCode: 'B-2', buildingId: target });
		const duplicate = await proposal('create_room', { roomCode: 'b2', buildingId: target });
		await fixture.db
			.update(editProposalsTable)
			.set({
				status: 'needs_changes',
				adminNote: 'Verify this room.',
				reviewedBy: 'Previous reviewer',
				reviewedAt: '2026-01-02 03:04:05'
			})
			.where(eq(editProposalsTable.id, duplicate));
		await approveProposal(first, reviewer);
		await expect(approveProposal(duplicate, reviewer)).rejects.toMatchObject({
			status: 409,
			message: expect.stringContaining('existing room')
		});
		const [row] = await fixture.db
			.select()
			.from(editProposalsTable)
			.where(eq(editProposalsTable.id, duplicate));
		expect(row.status).toBe('needs_changes');
		expect(row.adminNote).toBe('Verify this room.');
		expect(row.reviewedBy).toBe('Previous reviewer');
		expect(row.reviewedAt).toBe('2026-01-02 03:04:05');
		expect(await fixture.db.select().from(roomsTable)).toHaveLength(1);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(1);
	});

	test('two approval calls for the same room leave exactly one published room', async () => {
		const target = await building('Fixture Hall', 10, 20);
		const first = await proposal('create_room', { roomCode: 'B-2', buildingId: target });
		const second = await proposal('create_room', { roomCode: 'b2', buildingId: target });
		const results = await Promise.allSettled([
			approveProposal(first, reviewer),
			approveProposal(second, reviewer)
		]);
		expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
		expect(results.filter((result) => result.status === 'rejected')).toMatchObject([
			{ reason: { status: 409 } }
		]);
		expect(await fixture.db.select().from(roomsTable)).toHaveLength(1);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(1);
		const proposals = await fixture.db.select().from(editProposalsTable);
		expect(proposals.map((row) => row.status).sort()).toEqual(['approved', 'pending']);
	});

	test('publishes a building and all bundled rooms in the same transaction', async () => {
		const id = await proposal('create_building', {
			buildingName: 'Fixture Hall',
			lat: 10,
			lon: 20,
			rooms: [{ roomCode: 'A' }, { roomCode: 'B' }]
		});
		await approveProposal(id, reviewer);
		// Each inserted row records the writing transaction in PostgreSQL's xmin.
		const { rows } = await fixture.client.query<{ writer: string }>(`
			SELECT xmin::text AS writer FROM buildings
			UNION ALL SELECT xmin::text AS writer FROM rooms
		`);
		expect(rows).toHaveLength(3);
		expect(new Set(rows.map((row) => row.writer)).size).toBe(1);
		expect(await fixture.db.select().from(editorHistoryTable)).toHaveLength(3);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(1);
	});

	test('a failed second room rolls back the whole bundle and its history', async () => {
		const id = await proposal('create_building', {
			buildingName: 'Fixture Hall',
			lat: 10,
			lon: 20,
			rooms: [{ roomCode: 'A' }, { roomCode: 'B' }]
		});
		await fixture.client.exec(
			"ALTER TABLE rooms ADD CONSTRAINT fixture_room_check CHECK (room_code <> 'B')"
		);
		try {
			await expect(approveProposal(id, reviewer)).rejects.toThrow();
			await expectStillPending(id);
			expect(await fixture.db.select().from(buildingsTable)).toHaveLength(0);
			expect(await fixture.db.select().from(roomsTable)).toHaveLength(0);
			expect(await fixture.db.select().from(editorHistoryTable)).toHaveLength(0);
			expect(await fixture.db.select().from(contributionsTable)).toHaveLength(0);
		} finally {
			await fixture.client.exec('ALTER TABLE rooms DROP CONSTRAINT fixture_room_check');
		}
	});

	test('a building bundle listing the same room twice stays open without partial publication', async () => {
		const duplicate = await proposal('create_building', {
			buildingName: 'Fixture Hall',
			lat: 10,
			lon: 20,
			rooms: [{ roomCode: 'C-1' }, { roomCode: 'c1' }]
		});
		await expect(approveProposal(duplicate, reviewer)).rejects.toMatchObject({
			status: 409,
			message: expect.stringContaining('twice')
		});
		await expectStillPending(duplicate);
		expect(await fixture.db.select().from(buildingsTable)).toHaveLength(0);
		expect(await fixture.db.select().from(roomsTable)).toHaveLength(0);
		expect(await fixture.db.select().from(contributionsTable)).toHaveLength(0);
	});
});
