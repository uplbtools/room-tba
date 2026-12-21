/**
 * Repoint every reference to the duplicate rooms at the canonical room, then
 * delete the duplicates. Runs inside the caller's transaction.
 */
import { sql } from 'drizzle-orm';

export type MergeTx = { execute: (query: ReturnType<typeof sql>) => PromiseLike<unknown> };

export async function mergeRoomsInto(
	tx: MergeTx,
	keepId: number,
	dropIds: number[],
	keepHasPosition: boolean
) {
	await tx.execute(sql`
          UPDATE classes SET room_id = ${keepId}
          WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	await tx.execute(sql`
          UPDATE final_exams SET room_id = ${keepId}
          WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	await tx.execute(sql`
          UPDATE organizations SET room_id = ${keepId}
          WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	// Positions: keep the canonical's; a duplicate's position only moves
	// over when the canonical has none.
	if (keepHasPosition) {
		await tx.execute(sql`
            DELETE FROM room_positions
            WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	} else {
		await tx.execute(sql`
            UPDATE room_positions SET room_id = ${keepId}
            WHERE id = (
              SELECT id FROM room_positions
              WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}
              ORDER BY updated_at DESC LIMIT 1)`);
		await tx.execute(sql`
            DELETE FROM room_positions
            WHERE room_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	}
	await tx.execute(sql`
          DELETE FROM aliases
          WHERE target_type = 'room'
            AND target_id IN ${sql.raw(`(${dropIds.join(',')})`)}
            AND normalized_alias IN (
              SELECT normalized_alias FROM aliases
              WHERE target_type = 'room' AND target_id = ${keepId})`);
	await tx.execute(sql`
          UPDATE aliases SET target_id = ${keepId}
          WHERE target_type = 'room'
            AND target_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	await tx.execute(sql`
          UPDATE edit_proposals SET entity_id = ${keepId}
          WHERE entity_type = 'room'
            AND entity_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	await tx.execute(sql`
          UPDATE editor_history SET entity_id = ${keepId}
          WHERE entity_type = 'room'
            AND entity_id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
	await tx.execute(sql`
          DELETE FROM rooms
          WHERE id IN ${sql.raw(`(${dropIds.join(',')})`)}`);
}
