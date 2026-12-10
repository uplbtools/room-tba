import { form, query } from '$app/server';
import { EventCreateSchema, EventProposalSchema, TableIdSchema } from '#lib/schema/functions.js';
import { createEvent, type EventWriteInput, updateEvent } from '#lib/services/admin/actions.js';
import { saveEntityCreate, saveEntityEdit } from '#lib/services/contribution/entity-edit.js';
import { slugifySegment } from '#lib/utils/site.js';
import { campusInputToWallString } from '#lib/utils/event/event-time.js';
import { getEventById as loadEvent } from '#lib/services/entity/event.js';
import { error } from '@sveltejs/kit';

/** One event by id. */
export const getEventById = query(TableIdSchema, async (id) => {
	const event = await loadEvent(id);

	if (!event) error(404, 'Not found');

	return event;
});

/** Editors publish an event edit. Everyone else files it as a proposal for review. */
export const addEventSuggestion = form(EventProposalSchema, async ({ meta, body }) => {
	const current = await loadEvent(meta.entityId);
	if (!current) error(404, 'Not found');
	const result = await saveEntityEdit({
		entityType: 'event',
		meta,
		body,
		current,
		publish: (patch, editedBy) => updateEvent(meta.entityId, patch, meta.baseVersion, editedBy)
	});
	if (result.published) await getEventById(String(meta.entityId)).refresh();
	return result;
});

/** Editors put an event on the map. Everyone else suggests one for review. */
export const addEvent = form(EventCreateSchema, async ({ meta, body }) => {
	const { lat, lon, startsAt, endsAt, description, ...rest } = body;
	return saveEntityCreate({
		entityType: 'create_event',
		meta,
		patch: {
			...rest,
			slug: `${slugifySegment(body.title)}-${Date.now().toString(36)}`,
			description: description || null,
			startsAt: campusInputToWallString(startsAt),
			endsAt: campusInputToWallString(endsAt),
			recurrence: 'none',
			isActive: true,
			includeInSeo: true,
			locations: [
				{ anchorType: 'custom', label: 'Event marker', lat, lon, isPrimary: true, sortOrder: 0 }
			],
			routes: []
		},
		publish: (patch, editedBy) => createEvent(patch as EventWriteInput, editedBy)
	});
});
