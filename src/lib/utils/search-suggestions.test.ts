import { describe, expect, it } from 'bun:test';
import { classSuggestions, closeMatchQuery, normalizeCourseQuery } from './search-suggestions';

describe('closeMatchQuery', () => {
	it('drops the trailing room number', () => {
		expect(closeMatchQuery('PSLH 1')).toBe('PSLH');
		expect(closeMatchQuery('pslh1')).toBe('pslh');
		expect(closeMatchQuery('ICS MH9')).toBe('ICS MH');
	});

	it('is null when there is no number or no stem left', () => {
		expect(closeMatchQuery('PSLH')).toBeNull();
		expect(closeMatchQuery('1')).toBeNull();
		expect(closeMatchQuery('P1')).toBeNull();
	});
});

describe('normalizeCourseQuery', () => {
	it('spaces and uppercases a course code', () => {
		expect(normalizeCourseQuery('cmsc21')).toBe('CMSC 21');
		expect(normalizeCourseQuery(' CMSC  21 ')).toBe('CMSC 21');
		expect(normalizeCourseQuery('math 27a')).toBe('MATH 27A');
	});

	it('is null for anything else', () => {
		expect(normalizeCourseQuery('CMSC')).toBeNull();
		expect(normalizeCourseQuery('Physical Sciences')).toBeNull();
	});
});

describe('classSuggestions', () => {
	const row = (id: number, courseCode: string, roomId: number | null, type = 'LEC') => ({
		id,
		courseCode,
		section: 'A',
		type,
		schedule: ['MWF 8-9'],
		roomId,
		roomCode: roomId ? 'PS C-203' : null
	});

	it('keeps exact course sections over longer codes', () => {
		const rows = [row(1, 'CMSC 21', 3), row(2, 'CMSC 215', 4)];
		expect(classSuggestions('CMSC 21', rows).map((s) => s.id)).toEqual([1]);
		expect(classSuggestions('CMSC 2', rows).map((s) => s.id)).toEqual([1, 2]);
	});

	it('names the room or says why there is none', () => {
		const [withRoom, thesis, none] = classSuggestions('CMSC 21', [
			row(1, 'CMSC 21', 3),
			row(2, 'CMSC 21', null, 'THE'),
			row(3, 'CMSC 21', null)
		]);
		expect(withRoom.secondary).toBe('PS C-203, MWF 8-9');
		expect(thesis.secondary).toBe('No room needed (thesis), MWF 8-9');
		expect(none.secondary).toBe('No room listed, MWF 8-9');
	});
});
