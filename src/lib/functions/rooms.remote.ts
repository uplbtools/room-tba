import { form, query } from '$app/server';
import { RoomCreateSchema, RoomProposalSchema, TableIdSchema } from '#lib/schema/functions.js';
import { buildingsTable, divisionsTable, roomsTable } from '#lib/server/db/schema.js';
import { db } from '#lib/utils/db.js';
import { error } from '@sveltejs/kit';
import { createRoom, updateRoom, type RoomCreateInput } from '#lib/services/admin/actions.js';
import { saveEntityCreate, saveEntityEdit } from '#lib/services/contribution/entity-edit.js';
import { eq } from 'drizzle-orm';

/** Every room in one building, with its division name. */
export const getRoomsByBuildingId = query(TableIdSchema, async (id) => {
	return db
		.select({
			id: roomsTable.id,
			code: roomsTable.code,
			divisionName: divisionsTable.divisionName
		})
		.from(roomsTable)
		.leftJoin(divisionsTable, eq(divisionsTable.id, roomsTable.divisionId))
		.where(eq(roomsTable.buildingId, id))
		.orderBy(roomsTable.code);
});

/** One room by id. */
export const getRoomById = query(TableIdSchema, async (id) => {
	const [entry] = await db
		.select({
			id: roomsTable.id,
			code: roomsTable.code,
			description: roomsTable.description,
			directions: roomsTable.directions,
			version: roomsTable.version,
			buildingId: roomsTable.buildingId,
			buildingName: buildingsTable.buildingName,
			lat: buildingsTable.lat,
			lon: buildingsTable.lon
		})
		.from(roomsTable)
		.leftJoin(buildingsTable, eq(buildingsTable.id, roomsTable.buildingId))
		.where(eq(roomsTable.id, id));

	if (!entry) error(404, 'Not found');

	return entry;
});

/** Editors publish a room edit. Everyone else files it as a proposal for review. */
export const addRoomSuggestion = form(RoomProposalSchema, async ({ meta, body }) => {
	const [current] = await db.select().from(roomsTable).where(eq(roomsTable.id, meta.entityId));
	if (!current) error(404, 'Not found');
	const result = await saveEntityEdit({
		entityType: 'room',
		meta,
		body,
		current,
		publish: (patch, editedBy) => updateRoom(meta.entityId, patch, meta.baseVersion, editedBy)
	});
	if (result.published) await getRoomById(String(meta.entityId)).refresh();
	return result;
});

/** Editors add a room to a building. Everyone else suggests one for review. */
export const addRoom = form(RoomCreateSchema, async ({ meta, body }) => {
	const result = await saveEntityCreate({
		entityType: 'create_room',
		meta,
		patch: body,
		publish: (patch, editedBy) => createRoom(patch as RoomCreateInput, editedBy)
	});
	if (result.published) await getRoomsByBuildingId(body.buildingId).refresh();
	return result;
});
