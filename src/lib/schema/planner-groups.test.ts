import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { CreateGroupSchema, GroupCodeSchema, PublishSchema } from './planner-groups.js';

const token = 'a'.repeat(43);

describe('planner group schemas', () => {
	it('accepts a 12 character code and nothing else', () => {
		expect(v.is(GroupCodeSchema, 'abcdefghjkmn')).toBe(true);
		expect(v.is(GroupCodeSchema, 'ABCDEFGHJKMN')).toBe(false);
		expect(v.is(GroupCodeSchema, 'short')).toBe(false);
	});

	it('trims names and parses the refs a form sends as JSON', () => {
		const out = v.parse(CreateGroupSchema, {
			groupName: '  BS CS block 3 ',
			name: ' Jon ',
			visibility: 'busy',
			termId: 1262,
			token,
			refs: JSON.stringify([['CMSC 21', 'T', 'LEC']])
		});
		expect(out.groupName).toBe('BS CS block 3');
		expect(out.name).toBe('Jon');
		expect(out.refs).toEqual([['CMSC 21', 'T', 'LEC']]);
	});

	it('rejects a long name, a bad visibility and oversized refs', () => {
		const base = { groupName: 'x', name: 'Jon', visibility: 'busy', termId: 1, token, refs: '[]' };
		expect(v.is(CreateGroupSchema, { ...base, name: 'x'.repeat(31) })).toBe(false);
		expect(v.is(CreateGroupSchema, { ...base, visibility: 'everything' })).toBe(false);
		const refs = Array.from({ length: 61 }, () => ['A 1', 'B', 'LEC']);
		expect(v.is(PublishSchema, { code: 'abcdefghjkmn', token, refs })).toBe(false);
	});
});
