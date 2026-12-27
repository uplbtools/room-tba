import { and, eq, sql } from 'drizzle-orm';
import { buildingsTable, roomsTable } from '#lib/server/db/schema.js';
import { db } from '#lib/utils/db.js';
import { normalizeEntityName } from '#lib/utils/entity/entity-names.js';

export class ProposalCreateConflictError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ProposalCreateConflictError';
	}
}

function labelKey(label: string): string {
	return normalizeEntityName(label) || label.trim().toLowerCase();
}

export type ProposalWriteTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function withWriter<T>(
	tx: ProposalWriteTx | undefined,
	write: (tx: ProposalWriteTx) => Promise<T>
) {
	return tx ? write(tx) : db.transaction(write, { isolationLevel: 'read committed' });
}

// Guard only proposal-created rows, without imposing a new unique index on
// historic duplicates or changing an editor's direct-publish/merge workflow.
// The transaction-scoped lock and insert use the same database connection.
export async function insertUniqueProposalRoom(
	values: typeof roomsTable.$inferInsert,
	tx?: ProposalWriteTx
) {
	const buildingId = Number(values.buildingId);
	if (!Number.isInteger(buildingId) || buildingId <= 0) {
		throw new ProposalCreateConflictError('Choose an existing building for this room.');
	}
	const key = labelKey(values.code);
	return withWriter(tx, async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext(${`proposal:create-room:${buildingId}:${key}`}))`
		);
		const candidates = await tx
			.select({ id: roomsTable.id, code: roomsTable.code })
			.from(roomsTable)
			.where(eq(roomsTable.buildingId, buildingId));
		const existing = candidates.find((candidate) => labelKey(candidate.code) === key);
		if (existing) {
			throw new ProposalCreateConflictError(
				`Room ${existing.code} already exists in this building (room #${existing.id}). Review the existing room or request changes to this suggestion.`
			);
		}
		return tx
			.insert(roomsTable)
			.values({ ...values, buildingId })
			.returning({ id: roomsTable.id });
	});
}

export async function insertUniqueProposalBuilding(
	values: typeof buildingsTable.$inferInsert,
	tx?: ProposalWriteTx
) {
	const key = labelKey(values.buildingName);
	return withWriter(tx, async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext(${`proposal:create-building:${key}:${values.lat}:${values.lon}`}))`
		);
		// A name alone or a position alone is not sufficient: multiple halls
		// may share a name, and distinct entities can use the same map pin.
		const candidates = await tx
			.select({ id: buildingsTable.id, name: buildingsTable.buildingName })
			.from(buildingsTable)
			.where(and(eq(buildingsTable.lat, values.lat), eq(buildingsTable.lon, values.lon)));
		const existing = candidates.find((candidate) => labelKey(candidate.name) === key);
		if (existing) {
			throw new ProposalCreateConflictError(
				`Building ${existing.name} already exists at this location (building #${existing.id}). Review the existing building or request changes to this suggestion.`
			);
		}
		return tx.insert(buildingsTable).values(values).returning();
	});
}
