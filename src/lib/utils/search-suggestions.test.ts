import { describe, expect, it } from 'bun:test';
import { closeMatchQuery } from './search-suggestions';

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
