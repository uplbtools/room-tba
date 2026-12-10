import { beforeEach, describe, expect, test, vi } from 'vitest';
import ToastStore from '../ui/ToastStore.svelte.js';
import MapEditStore from './MapEditStore.svelte.js';

const movePin = vi.hoisted(() => vi.fn());
vi.mock('#lib/functions/pins.remote.js', () => ({ movePin }));

const pin = { entityType: 'building', id: 4, name: 'CAS', version: 2 } as const;
const to = { lat: 14.1, lon: 121.2 };
let toast: ToastStore;
let store: MapEditStore;

beforeEach(() => {
	movePin.mockReset();
	toast = new ToastStore();
	store = new MapEditStore(() => true, toast);
});

describe('MapEditStore', () => {
	test('toggles on and off', () => {
		store.toggle();
		expect(store.enabled).toBe(true);
		store.toggle();
		expect(store.enabled).toBe(false);
	});

	test('stays off while the user cannot publish', () => {
		let allowed = true;
		const gated = new MapEditStore(() => allowed, toast);
		gated.toggle();
		allowed = false;
		expect(gated.enabled).toBe(false);
	});

	test('close turns it off', () => {
		store.toggle();
		store.close();
		expect(store.enabled).toBe(false);
	});

	test('movePin sends the new spot with the version the pin was read at', async () => {
		movePin.mockResolvedValue({ published: true, version: 3 });
		expect(await store.movePin(pin, to)).toBe(true);
		expect(movePin).toHaveBeenCalledWith({
			entityType: 'building',
			entityId: 4,
			baseVersion: 2,
			...to
		});
	});

	test('a proposal is not reported as a move', async () => {
		movePin.mockResolvedValue({ published: false, version: 2 });
		expect(await store.movePin(pin, to)).toBe(false);
	});

	test('a failed save is reported', async () => {
		movePin.mockRejectedValue(new Error('boom'));
		expect(await store.movePin(pin, to)).toBe(false);
	});
});
