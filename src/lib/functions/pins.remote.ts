import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { PinMoveSchema } from '#lib/schema/functions.js';
import {
	buildingsTable,
	dormsTable,
	organizationsTable,
	placesTable
} from '#lib/server/db/schema.js';
import {
	updateBuilding,
	updateDorm,
	updateOrganization,
	updatePlace
} from '#lib/services/admin/actions.js';
import { saveEntityEdit } from '#lib/services/contribution/entity-edit.js';
import { db } from '#lib/utils/db.js';
import { getMapBuildingsData } from './buildings.remote.js';
import { getMapDormsData } from './dorms.remote.js';
import { getMapOrgsData } from './organizations.remote.js';
import { getMapPlacesData } from './places.remote.js';

const pins = {
	building: {
		load: (id: number) => db.select().from(buildingsTable).where(eq(buildingsTable.id, id)),
		update: updateBuilding,
		refresh: () => getMapBuildingsData().refresh()
	},
	dorm: {
		load: (id: number) => db.select().from(dormsTable).where(eq(dormsTable.id, id)),
		update: updateDorm,
		refresh: () => getMapDormsData().refresh()
	},
	organization: {
		load: (id: number) => db.select().from(organizationsTable).where(eq(organizationsTable.id, id)),
		update: updateOrganization,
		refresh: () => getMapOrgsData().refresh()
	},
	place: {
		load: (id: number) => db.select().from(placesTable).where(eq(placesTable.id, id)),
		update: updatePlace,
		refresh: () => getMapPlacesData().refresh()
	}
};

/** Editors move a pin right away. Everyone else files the new spot as a proposal. */
export const movePin = command(PinMoveSchema, async (move) => {
	const pin = pins[move.entityType];
	const [current] = await pin.load(move.entityId);
	if (!current) error(404, 'Not found');
	const result = await saveEntityEdit({
		entityType: move.entityType,
		meta: { entityId: move.entityId, baseVersion: move.baseVersion, submitterName: '' },
		body: { lat: move.lat, lon: move.lon },
		current,
		publish: (patch, editedBy) => pin.update(move.entityId, patch, move.baseVersion, editedBy)
	});
	if (result.published) await pin.refresh();
	return { ...result, version: result.published ? move.baseVersion + 1 : move.baseVersion };
});
