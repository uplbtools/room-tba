type Point = [x: number, y: number];

const EDGES: Record<number, Point[]> = {
	0: [
		[0, 0],
		[1, 0]
	],
	15: [
		[0, 0],
		[0.5, 30],
		[1, 0]
	],
	30: [
		[0, 0],
		[1, 60]
	],
	45: [
		[0, 60],
		[0.5, 30],
		[1, 60]
	]
};

function edge(min: number): Point[] {
	const base = min - (min % 60);
	const points = EDGES[min % 60] ?? [
		[0, min - base],
		[1, min - base]
	];
	return points.map(([x, y]) => [x, base + y]);
}

/** Box (in minutes) and clip-path of a timetable block, cut at :15, :30 and :45 like AMIS. */
export function blockShape(startMin: number, endMin: number) {
	const top = edge(startMin);
	const bottom = edge(endMin).reverse();
	const boxTop = Math.min(...top.map(([, y]) => y));
	const boxBottom = Math.max(...bottom.map(([, y]) => y));
	const clip = [...top, ...bottom]
		.map(([x, y]) => `${x * 100}% ${+(((y - boxTop) / (boxBottom - boxTop)) * 100).toFixed(2)}%`)
		.join(', ');
	return { boxTop, boxBottom, clip: `polygon(${clip})` };
}
