import { describe, expect, it } from 'vitest';
import { blockShape } from './block-shape.js';

describe('blockShape', () => {
	it('keeps whole hours square', () => {
		const s = blockShape(10 * 60, 11 * 60);
		expect([s.boxTop, s.boxBottom]).toEqual([600, 660]);
		expect(s.clip).toBe('polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)');
	});

	it('cuts a :30 start and end along the hour cell diagonal', () => {
		const s = blockShape(8 * 60 + 30, 10 * 60 + 30);
		expect([s.boxTop, s.boxBottom]).toEqual([480, 660]);
		expect(s.clip).toBe('polygon(0% 0%, 100% 33.33%, 100% 100%, 0% 66.67%)');
	});

	it('notches :15 and :45 edges at the half hour', () => {
		const s = blockShape(7 * 60 + 45, 9 * 60 + 15);
		expect([s.boxTop, s.boxBottom]).toEqual([450, 570]);
		expect(s.clip).toBe('polygon(0% 25%, 50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%)');
	});

	it('keeps other minutes flat at their exact time', () => {
		const s = blockShape(10 * 60 + 20, 11 * 60 + 50);
		expect([s.boxTop, s.boxBottom]).toEqual([620, 710]);
	});
});
