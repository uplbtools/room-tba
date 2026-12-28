import { describe, expect, it } from 'vitest';
import {
	classSuggestions,
	closeMatchQuery,
	courseMatchesQuery,
	fuzzyCourseDistance,
	normalizeCoursePrefix,
	normalizeCourseQuery,
	resolveCourseCodes
} from './search-suggestions';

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

	it('accepts hyphens and mixed case', () => {
		expect(normalizeCourseQuery('CMSC-21')).toBe('CMSC 21');
	});
});

describe('normalizeCoursePrefix', () => {
	it('normalizes no-space, hyphenated and partial course codes', () => {
		expect(normalizeCoursePrefix('cmsc21')).toBe('CMSC 21');
		expect(normalizeCoursePrefix('CMSC-21')).toBe('CMSC 21');
		expect(normalizeCoursePrefix('CMSC')).toBe('CMSC');
		expect(normalizeCoursePrefix('  cmsc  2 ')).toBe('CMSC 2');
		expect(normalizeCoursePrefix('   ')).toBeNull();
	});

	it('keeps letter-digit-letter tokens like E2E whole', () => {
		expect(normalizeCoursePrefix('E2E')).toBe('E2E');
		expect(normalizeCoursePrefix('e2e')).toBe('E2E');
		expect(normalizeCoursePrefix('E2E 101')).toBe('E2E 101');
	});
});

describe('course typo matching', () => {
	it('corrects a letter transposition but not a different valid number', () => {
		expect(fuzzyCourseDistance('CMCS 21', 'CMSC 21')).toBe(1);
		expect(courseMatchesQuery('CMCS 21', 'CMSC 21')).toBe(true);
		expect(courseMatchesQuery('CMCS 2', 'CMSC 21')).toBe(true);
		expect(courseMatchesQuery('CMSC 21', 'CMSC 214')).toBe(true);
		expect(courseMatchesQuery('CMSC 21', 'CMSC 12')).toBe(false);
		expect(resolveCourseCodes('CMCS 21', ['CMSC 21', 'CMSC 214', 'CMSC 12', 'MATH 27'])).toEqual([
			'CMSC 21'
		]);
	});

	it('prefers exact and prefix matches over fuzzy candidates', () => {
		expect(resolveCourseCodes('CMSC 21', ['CMSC 214', 'CMSC 21', 'CMSC 123'])).toEqual([
			'CMSC 21',
			'CMSC 214'
		]);
		expect(resolveCourseCodes('cmsc2', ['CMSC 21', 'CMSC 214', 'MATH 27'])).toEqual([
			'CMSC 21',
			'CMSC 214'
		]);
	});

	it('accepts fuzzy-returned class rows for a typo query', () => {
		const row = (id: number, courseCode: string) => ({
			id,
			courseCode,
			section: 'A',
			type: 'LEC',
			schedule: ['MWF 8-9'],
			roomId: 1,
			roomCode: 'PS C-203'
		});
		const found = classSuggestions('CMCS 21', [row(1, 'CMSC 21'), row(2, 'CMSC 12')]);
		expect(found.map((item) => item.id)).toEqual([1]);
		expect(found[0]?.courseCode).toBe('CMSC 21');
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
