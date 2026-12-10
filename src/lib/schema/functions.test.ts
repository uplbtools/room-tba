import * as v from 'valibot';
import { describe, expect, test } from 'vitest';
import { BuildingCreateSchema, RoomProposalSchema } from './functions';

const meta = { entityId: 1, baseVersion: 1, submitterName: 'Test' };

describe('RoomProposalSchema', () => {
	test('trims the description and leaves it optional', () => {
		const withText = v.parse(RoomProposalSchema, {
			meta,
			body: { description: '  The HPC room. ' }
		});
		expect(withText.body.description).toBe('The HPC room.');

		const without = v.parse(RoomProposalSchema, { meta, body: { directions: 'Wing C' } });
		expect(without.body.description).toBeUndefined();
	});
});

describe('BuildingCreateSchema', () => {
	const meta = { submitterName: 'Test' };

	test('needs a name and a pin', () => {
		const ok = v.safeParse(BuildingCreateSchema, {
			meta,
			body: { buildingName: ' Hall ', directions: '', lat: 14.16, lon: 121.24 }
		});
		expect(ok.success && ok.output.body.buildingName).toBe('Hall');

		const noPin = v.safeParse(BuildingCreateSchema, {
			meta,
			body: { buildingName: 'Hall', directions: '' }
		});
		expect(noPin.success).toBe(false);

		const noName = v.safeParse(BuildingCreateSchema, {
			meta,
			body: { buildingName: ' ', directions: '', lat: 14.16, lon: 121.24 }
		});
		expect(noName.success).toBe(false);
	});
});
