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

	it.each([0, 15, 30, 45, 20])(
		'tiles a class ending at :%i with the next one starting then',
		(min) => {
			const at = 9 * 60 + min;
			const points = (clip: string, boxTop: number, boxBottom: number) =>
				clip
					.slice(8, -1)
					.split(', ')
					.map((p) => {
						const [x, y] = p.split(' ').map(parseFloat);
						return [x, +(boxTop + (y / 100) * (boxBottom - boxTop)).toFixed(1)];
					});
			const a = blockShape(7 * 60, at);
			const b = blockShape(at, 11 * 60);
			const aPts = points(a.clip, a.boxTop, a.boxBottom);
			const bPts = points(b.clip, b.boxTop, b.boxBottom);
			const edge = bPts.slice(0, bPts.length - 2);
			expect(aPts.slice(aPts.length - edge.length).reverse()).toEqual(edge);
		}
	);

	it('keeps text clear of the cuts', () => {
		const s = blockShape(8 * 60 + 30, 10 * 60 + 30);
		expect([s.textTop, s.textBottom]).toEqual([540, 600]);
	});
});
