import { SvelteSet } from 'svelte/reactivity';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ACTIVE_TERM_LS_KEY } from '../../store-types';

const { getTerms } = vi.hoisted(() => ({ getTerms: vi.fn() }));
vi.mock('#lib/functions/terms.remote.js', () => ({ getTerms }));

import TermStore from './TermStore.svelte.js';

const terms = [
	{
		id: 1262,
		label: 'AY 2026-2027 2nd Semester',
		startsOn: null,
		endsOn: null,
		isDefault: false,
		isActive: true,
		sortOrder: 0,
		classesImportedAt: '2026-12-03T12:00:00',
		classCount: 40
	},
	{
		id: 1261,
		label: 'AY 2026-2027 1st Semester',
		startsOn: '2026-08-17',
		endsOn: '2026-12-06',
		isDefault: true,
		isActive: true,
		sortOrder: 0,
		classesImportedAt: '2026-08-01T12:00:00',
		classCount: 13274
	}
];

describe('TermStore planner default', () => {
	const open = new SvelteSet<string>();

	const load = async () => {
		const store = new TermStore(() => open.has('planner'));
		await store.init();
		return store;
	};

	beforeEach(() => {
		open.clear();
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-03T09:00:00+08:00'));
		getTerms.mockReset();
		getTerms.mockResolvedValue(terms);
		localStorage.removeItem(ACTIVE_TERM_LS_KEY);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test('the planner opens on the newer imported term and the map keeps the default', async () => {
		const store = await load();
		expect(store.activeTermId).toBe(1261);

		open.add('planner');
		expect(store.activeTermId).toBe(1262);
		expect(store.defaultTermId).toBe(1262);

		open.clear();
		expect(store.activeTermId).toBe(1261);
		expect(localStorage.getItem(ACTIVE_TERM_LS_KEY)).toBeNull();
	});

	test('a stored pick wins on both screens', async () => {
		localStorage.setItem(ACTIVE_TERM_LS_KEY, '1261');
		const store = await load();
		open.add('planner');
		expect(store.activeTermId).toBe(1261);
	});

	test('a picked term wins over the planner default and persists', async () => {
		open.add('planner');
		const store = await load();

		store.setTerm(1261);
		expect(localStorage.getItem(ACTIVE_TERM_LS_KEY)).toBe('1261');
		expect(store.activeTermId).toBe(1261);
	});

	test('keeps the default when no newer term has imported classes', async () => {
		getTerms.mockResolvedValue(
			terms.map((t) => (t.id === 1262 ? { ...t, classesImportedAt: null } : t))
		);
		const store = await load();
		open.add('planner');
		expect(store.activeTermId).toBe(1261);
	});

	test('preserves a ?term deep link while terms load', async () => {
		getTerms.mockResolvedValue([
			...terms,
			{
				id: 1252,
				label: 'AY 2026-2027 Summer',
				startsOn: null,
				endsOn: null,
				isDefault: false,
				isActive: true,
				sortOrder: 0,
				classesImportedAt: null,
				classCount: 10
			}
		]);
		window.history.replaceState(null, '', '/map/planner?term=1252');
		try {
			const store = new TermStore(() => true);
			const pending = store.init();
			// Before the term list resolves, the deep link must stay in the URL.
			expect(window.location.search).toBe('?term=1252');

			await pending;
			expect(store.activeTermId).toBe(1252);
			expect(window.location.search).toBe('?term=1252');
		} finally {
			window.history.replaceState(null, '', '/');
		}
	});
});
