/**
 * Merge the duplicate Copeland Gymnasium rooms (building 32) that AMIS and
 * contributors created under a second spelling of the same room.
 *
 * Each pair is a code in the house style (LR2A, DANCE AREA 3, Chess Room)
 * and a spelling variant that points at the same room. Classes, finals,
 * organizations, positions, aliases and edit history move to the kept room,
 * the variant becomes an alias of it, and the variant row is deleted. Rooms
 * that could be two different rooms (LR3-EB GYM could be 3A or 3B, EB GYM,
 * LR1-EB GYM) are left alone.
 *
 * Dry run by default. Pass --prod to read PROD_DATABASE_URL (the ids below are
 * verified against production), and --apply to write. A drifted row aborts
 * the run, and a count mismatch rolls the transaction back.
 *
 *   bun run scripts/merge-copeland-rooms.ts --prod [--apply]
 */

import { sql } from 'drizzle-orm';
import { recordBulkHistory, type BulkOperation } from '../src/lib/services/bulk-history';
import { normalizeAlias } from '../src/lib/utils/site';
import { mergeRoomsInto, type MergeTx } from './lib/merge-rooms';
import { loadEnv } from './load-env';
import { openDb } from './record-bulk-history';

const OP_KEY = '2026-12-copeland-room-merge';
const BUILDING_ID = 32;

export type CopelandGroup = {
	keepId: number;
	keepCode: string;
	dropId: number;
	dropCode: string;
	fullName?: string;
};

export const GROUPS: CopelandGroup[] = [
	{
		keepId: 420,
		keepCode: 'LR2A',
		dropId: 785,
		dropCode: 'LECTURE ROOM 2A',
		fullName: 'Lecture Room 2A'
	},
	{
		keepId: 421,
		keepCode: 'LR2B',
		dropId: 609,
		dropCode: 'LECTURE ROOM 2B',
		fullName: 'Lecture Room 2B'
	},
	{
		keepId: 422,
		keepCode: 'LR3A',
		dropId: 618,
		dropCode: 'LECTURE ROOM 3A',
		fullName: 'Lecture Room 3A'
	},
	{
		keepId: 423,
		keepCode: 'LR3B',
		dropId: 605,
		dropCode: 'Lecture Room 3B',
		fullName: 'Lecture Room 3B'
	},
	{ keepId: 786, keepCode: 'DANCE AREA 3', dropId: 606, dropCode: 'DA3-EB GYM' },
	{ keepId: 603, keepCode: 'Chess Room', dropId: 564, dropCode: 'CH-EB GYM' }
];

type Query = MergeTx & {
	execute: (query: ReturnType<typeof sql>) => PromiseLike<{ rows: unknown[] }>;
};

type RoomRow = {
	id: number;
	room_code: string;
	building_id: number | null;
	full_name: string | null;
	directions: string | null;
	description: string | null;
	image_url: string | null;
	category: string | null;
	version: number;
	has_position: boolean;
};

export type Refs = Record<'classes' | 'final_exams' | 'organizations' | 'room_positions', number>;

async function rows<T>(tx: Query, query: ReturnType<typeof sql>): Promise<T[]> {
	return (await tx.execute(query)).rows as T[];
}

async function getRoom(tx: Query, id: number): Promise<RoomRow | undefined> {
	return (
		await rows<RoomRow>(
			tx,
			sql`SELECT r.id, r.room_code, r.building_id, r.full_name, r.directions, r.description,
          r.image_url, r.category, r.version,
          EXISTS (SELECT 1 FROM room_positions p WHERE p.room_id = r.id) AS has_position
        FROM rooms r WHERE r.id = ${id}`
		)
	)[0];
}

export async function countRefs(tx: Query, ids: number[]): Promise<Refs> {
	const list = sql.raw(`(${ids.join(',')})`);
	const [row] = await rows<Refs>(
		tx,
		sql`SELECT
      (SELECT count(*)::int FROM classes WHERE room_id IN ${list}) AS classes,
      (SELECT count(*)::int FROM final_exams WHERE room_id IN ${list}) AS final_exams,
      (SELECT count(*)::int FROM organizations WHERE room_id IN ${list}) AS organizations,
      (SELECT count(*)::int FROM room_positions WHERE room_id IN ${list}) AS room_positions`
	);
	return row;
}

export type GroupResult = { group: CopelandGroup; before: Refs; after: Refs };

/** Merge one pair inside the caller's transaction and verify nothing was lost. */
export async function mergeGroup(tx: Query, group: CopelandGroup): Promise<GroupResult> {
	const keep = await getRoom(tx, group.keepId);
	const drop = await getRoom(tx, group.dropId);
	for (const [room, id, code] of [
		[keep, group.keepId, group.keepCode],
		[drop, group.dropId, group.dropCode]
	] as const) {
		if (!room || room.room_code !== code || room.building_id !== BUILDING_ID) {
			throw new Error(
				`Room #${id} is no longer "${code}" in building #${BUILDING_ID}; re-audit before merging.`
			);
		}
	}
	if (!keep || !drop) throw new Error('unreachable');

	const keepBefore = await countRefs(tx, [keep.id]);
	const dropBefore = await countRefs(tx, [drop.id]);

	await tx.execute(sql`
    UPDATE rooms SET
      directions = COALESCE(directions, ${drop.directions}),
      description = COALESCE(description, ${drop.description}),
      image_url = COALESCE(image_url, ${drop.image_url}),
      category = COALESCE(category, ${drop.category}),
      full_name = COALESCE(full_name, ${group.fullName ?? null}),
      version = version + 1,
      updated_at = now()
    WHERE id = ${keep.id}`);
	await mergeRoomsInto(tx, keep.id, [drop.id], keep.has_position);
	await tx.execute(sql`
    INSERT INTO aliases (alias, normalized_alias, target_type, target_id, source, confidence)
    VALUES (${group.dropCode}, ${normalizeAlias(group.dropCode)}, 'room', ${keep.id}, ${OP_KEY}, 'verified')
    ON CONFLICT DO NOTHING`);

	const after = await countRefs(tx, [keep.id]);
	const left = await countRefs(tx, [drop.id]);
	const [gone] = await rows<{ n: number }>(
		tx,
		sql`SELECT count(*)::int AS n FROM rooms WHERE id = ${drop.id}`
	);
	for (const key of ['classes', 'final_exams', 'organizations'] as const) {
		if (after[key] !== keepBefore[key] + dropBefore[key] || left[key] !== 0) {
			throw new Error(`${group.keepCode}: ${key} count changed, rolling back.`);
		}
	}
	if (gone.n !== 0 || left.room_positions !== 0) {
		throw new Error(`${group.dropCode} was not fully removed, rolling back.`);
	}
	return { group, before: sumRefs(keepBefore, dropBefore), after };
}

function sumRefs(a: Refs, b: Refs): Refs {
	return {
		classes: a.classes + b.classes,
		final_exams: a.final_exams + b.final_exams,
		organizations: a.organizations + b.organizations,
		room_positions: a.room_positions + b.room_positions
	};
}

const apply = process.argv.includes('--apply');
const production = process.argv.includes('--prod');

async function main(): Promise<void> {
	if (!production) {
		throw new Error('Pass --prod: this plan is verified against production IDs.');
	}
	loadEnv();
	if (!process.env.PROD_DATABASE_URL) throw new Error('PROD_DATABASE_URL is required with --prod.');
	process.env.DATABASE_URL = process.env.PROD_DATABASE_URL;
	const { db, close } = openDb();
	const q = db as unknown as Query;
	try {
		const allIds = GROUPS.flatMap((g) => [g.keepId, g.dropId]);
		const before = await countRefs(q, allIds);
		console.log(`Copeland merge: ${GROUPS.length} groups, references before`, before);
		for (const g of GROUPS) {
			const drop = await countRefs(q, [g.dropId]);
			console.log(`  keep #${g.keepId} "${g.keepCode}"  <=  #${g.dropId} "${g.dropCode}"`, drop);
		}
		if (!apply) {
			console.log('\nDry run. Pass --apply to write.');
			return;
		}

		const operations: BulkOperation[] = [];
		await db.transaction(async (tx) => {
			for (const g of GROUPS) {
				const result = await mergeGroup(tx as unknown as Query, g);
				operations.push({
					opKey: OP_KEY,
					entityType: 'room',
					entityId: g.keepId,
					action: 'merge',
					before: { mergedFrom: { id: g.dropId, code: g.dropCode } },
					after: { code: g.keepCode, references: result.after },
					reason: `Merged duplicate Copeland room "${g.dropCode}" (#${g.dropId}) into "${g.keepCode}".`
				});
			}
			const after = await countRefs(
				tx as unknown as Query,
				GROUPS.map((g) => g.keepId)
			);
			for (const key of ['classes', 'final_exams', 'organizations'] as const) {
				if (after[key] !== before[key]) throw new Error(`Total ${key} changed, rolling back.`);
			}
			await tx.execute(sql`
        UPDATE "update" SET sync_key = gen_random_uuid()
        WHERE table_name IN ('rooms', 'classes', 'final_exams', 'aliases')`);
			await recordBulkHistory(tx as never, operations, { dryRun: false });
			console.log('references after', after);
		});
		console.log(`\nMerged ${GROUPS.length} Copeland room groups with audit history.`);
	} finally {
		await close();
	}
}

if (import.meta.main) {
	main().catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	});
}
