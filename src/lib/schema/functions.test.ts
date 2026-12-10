import * as v from 'valibot';
import { describe, expect, test } from 'vitest';
import { RoomProposalSchema } from './functions';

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
