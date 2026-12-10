import { afterEach, describe, expect, test, vi } from 'vitest';

const env = vi.hoisted(() => ({ PUBLIC_MAPTILER_KEY: undefined as string | undefined }));
vi.mock('$app/env/public', () => env);

import {
	applyMaptilerKeyToText,
	CAMPUS_MAP_STYLE_URL,
	FALLBACK_MAP_STYLE_URL,
	loadCampusMapStyle,
	MAPTILER_KEY_PLACEHOLDER
} from '#lib/utils/map/maptiler-key.js';

const TILEJSON_URL = 'https://tiles.openfreemap.org/planet';

/** liberty-customized.json in miniature, served from our own origin. */
const CAMPUS_STYLE = {
	version: 8,
	name: 'campus',
	sources: { openmaptiles: { type: 'vector', url: TILEJSON_URL } },
	layers: [{ id: 'background', type: 'background' }]
};

const POSITRON_STYLE = {
	version: 8,
	name: 'positron',
	sources: { openmaptiles: { type: 'vector', url: 'https://example.invalid' } },
	layers: []
};

type StyleShape = { name?: string; sources?: Record<string, unknown> };

const realFetch = globalThis.fetch;

function json(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

/** Serves the campus style, the OpenFreeMap TileJSON with the given status, and positron. */
function stubNetwork({ tileStatus }: { tileStatus: number }) {
	const calls: string[] = [];
	globalThis.fetch = (async (input: string | URL | Request) => {
		const url = String(input);
		calls.push(url);
		if (url === CAMPUS_MAP_STYLE_URL) return json(CAMPUS_STYLE);
		if (url === TILEJSON_URL) {
			return tileStatus === 200
				? json({ tiles: ['https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf'] })
				: new Response('Unavailable', { status: tileStatus });
		}
		if (url === FALLBACK_MAP_STYLE_URL) return json(POSITRON_STYLE);
		throw new Error(`unexpected fetch: ${url}`);
	}) as typeof fetch;
	return calls;
}

afterEach(() => {
	globalThis.fetch = realFetch;
	env.PUBLIC_MAPTILER_KEY = undefined;
});

describe('loadCampusMapStyle', () => {
	test('serves the campus style from OpenFreeMap without a MapTiler key', async () => {
		env.PUBLIC_MAPTILER_KEY = undefined;
		const calls = stubNetwork({ tileStatus: 200 });

		const style = await loadCampusMapStyle<StyleShape>();

		expect(style.name).toBe('campus');
		expect(calls).not.toContain(FALLBACK_MAP_STYLE_URL);
		expect(calls.some((c) => c.includes('maptiler.com'))).toBe(false);
	});

	test('falls back to positron when the tile source is down', async () => {
		const calls = stubNetwork({ tileStatus: 503 });

		const style = await loadCampusMapStyle<StyleShape>();

		expect(calls).toContain(TILEJSON_URL);
		expect(style.name).toBe('positron');
	});

	test('falls back when the tile probe cannot connect', async () => {
		globalThis.fetch = (async (input: string | URL | Request) => {
			const url = String(input);
			if (url === CAMPUS_MAP_STYLE_URL) return json(CAMPUS_STYLE);
			if (url === FALLBACK_MAP_STYLE_URL) return json(POSITRON_STYLE);
			throw new TypeError('network error');
		}) as typeof fetch;

		const style = await loadCampusMapStyle<StyleShape>();
		expect(style.name).toBe('positron');
	});

	test('raster last resort when OpenFreeMap is unreachable too', async () => {
		globalThis.fetch = (async (input: string | URL | Request) => {
			if (String(input) === CAMPUS_MAP_STYLE_URL) return json(CAMPUS_STYLE);
			throw new TypeError('network error');
		}) as typeof fetch;

		const style = await loadCampusMapStyle<StyleShape>();
		expect(style.sources).toHaveProperty('osm');
	});
});

describe('maptiler-key', () => {
	test('replaces placeholder in tile URLs', () => {
		const url = `https://api.maptiler.com/tiles/v3-openmaptiles/tiles.json?key=${MAPTILER_KEY_PLACEHOLDER}`;
		expect(applyMaptilerKeyToText(url, 'test-key')).toBe(
			'https://api.maptiler.com/tiles/v3-openmaptiles/tiles.json?key=test-key'
		);
	});

	test('replaces every placeholder in serialized style JSON', () => {
		const json = JSON.stringify({
			sources: {
				openmaptiles: {
					url: `https://api.maptiler.com/example?key=${MAPTILER_KEY_PLACEHOLDER}`
				}
			}
		});
		const out = applyMaptilerKeyToText(json, 'abc123');
		expect(out).not.toContain(MAPTILER_KEY_PLACEHOLDER);
		expect(out).toContain('abc123');
	});
});
