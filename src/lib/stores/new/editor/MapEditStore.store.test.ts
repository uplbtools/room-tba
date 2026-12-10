import { describe, expect, test } from 'vitest';
import MapEditStore from './MapEditStore.svelte.js';

describe('MapEditStore', () => {
	test('toggles on and off', () => {
		const store = new MapEditStore(() => true);
		store.toggle();
		expect(store.enabled).toBe(true);
		store.toggle();
		expect(store.enabled).toBe(false);
	});

	test('stays off while the user cannot publish', () => {
		let allowed = true;
		const store = new MapEditStore(() => allowed);
		store.toggle();
		allowed = false;
		expect(store.enabled).toBe(false);
	});

	test('close turns it off', () => {
		const store = new MapEditStore(() => true);
		store.toggle();
		store.close();
		expect(store.enabled).toBe(false);
	});
});
