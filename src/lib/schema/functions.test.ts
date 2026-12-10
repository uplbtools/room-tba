import * as v from 'valibot';
import { describe, expect, test } from 'vitest';
import {
	BuildingCreateSchema,
	DormCreateSchema,
	OrgCreateSchema,
	RoomCreateSchema,
	RoomProposalSchema
} from './functions';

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

describe('DormCreateSchema', () => {
	const meta = { submitterName: 'Test' };
	const pin = { lat: 14.16, lon: 121.24 };

	test('needs a name, a gender and a pin', () => {
		const ok = v.safeParse(DormCreateSchema, {
			meta,
			body: { dormName: 'Kamia', gender: 'Co-ed', ...pin }
		});
		expect(ok.success).toBe(true);

		for (const body of [
			{ dormName: 'Kamia', gender: 'Other', ...pin },
			{ dormName: 'Kamia', gender: 'Male' },
			{ dormName: '', gender: 'Male', ...pin }
		]) {
			expect(v.safeParse(DormCreateSchema, { meta, body }).success).toBe(false);
		}
	});
});

describe('OrgCreateSchema', () => {
	const meta = { submitterName: 'Test' };
	const base = { name: 'ACSS', category: 'student-org', description: '' };

	test('needs a building or a pin', () => {
		expect(v.safeParse(OrgCreateSchema, { meta, body: { ...base, buildingId: 4 } }).success).toBe(
			true
		);
		expect(
			v.safeParse(OrgCreateSchema, { meta, body: { ...base, lat: 14.16, lon: 121.24 } }).success
		).toBe(true);
		expect(v.safeParse(OrgCreateSchema, { meta, body: base }).success).toBe(false);
		expect(
			v.safeParse(OrgCreateSchema, { meta, body: { ...base, category: 'club', buildingId: 4 } })
				.success
		).toBe(false);
	});
});

describe('RoomCreateSchema', () => {
	const meta = { submitterName: 'Test' };

	test('needs a building and a code', () => {
		const ok = v.safeParse(RoomCreateSchema, {
			meta,
			body: { buildingId: 3, roomCode: ' A-101 ', fullName: '' }
		});
		expect(ok.success && ok.output.body.roomCode).toBe('A-101');
		expect(
			v.safeParse(RoomCreateSchema, { meta, body: { roomCode: 'A-101', fullName: '' } }).success
		).toBe(false);
		expect(
			v.safeParse(RoomCreateSchema, { meta, body: { buildingId: 3, roomCode: ' ', fullName: '' } })
				.success
		).toBe(false);
	});
});
