import { describe, expect, test } from 'vitest';
import { overlayLive, parseLiveClasses } from './live-classes.js';

const lab = {
	id: 2,
	course_code: 'CMSC 21',
	course: { title: 'Fundamentals of Programming' },
	section: 'T-3L',
	type: 'LAB',
	term_id: 1262,
	facility_id: 'ICS PC3',
	class_dates: [{ date: 'TH', start_time: '1:00PM', end_time: '4:00PM' }],
	parent: {
		id: 1,
		section: 'T',
		type: 'LEC',
		term_id: 1262,
		facility_id: 'ICSMH',
		class_dates: [{ date: 'TTH', start_time: '10:00AM', end_time: '11:00AM' }]
	}
};

describe('live AMIS classes', () => {
	test('AMIS sections win, rooms come from the database and parents surface', () => {
		const live = parseLiveClasses(1262, [lab])!;
		expect(live.rows).toHaveLength(2);
		const db = {
			id: 9,
			courseCode: 'CMSC 21',
			section: 'T',
			type: 'LEC',
			roomCode: 'ICSMH',
			roomId: 5,
			directions: '2F',
			schedule: ['W 7:00AM-8:00AM'],
			courseTitle: 'old',
			termId: 1262
		};
		const rows = overlayLive(live, 'cmsc 2', [db]);
		expect(rows.map((r) => [r.section, r.type, r.id, r.roomId])).toEqual([
			['T-3L', 'LAB', -1, null],
			['T', 'LEC', 9, 5]
		]);
		expect(rows[1].schedule).toEqual(['TTh 10:00AM-11:00AM']);
		expect(rows[0].roomCode).toBe('ICS PC3');
		expect(rows[1].courseTitle).toBe('Fundamentals of Programming');
	});

	test('other prefixes and empty payloads fall through', () => {
		expect(overlayLive(parseLiveClasses(1262, [lab])!, 'MATH', [])).toEqual([]);
		expect(parseLiveClasses(1262, [])).toBeNull();
	});
});
