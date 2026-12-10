import { beforeEach, describe, expect, test, vi } from 'vitest';
import ToastStore from '../ui/ToastStore.svelte.js';
import MapEditStore from './MapEditStore.svelte.js';

const movePin = vi.hoisted(() => vi.fn());
vi.mock('#lib/functions/pins.remote.js', () => ({ movePin }));

const pin = { entityType: 'building', id: 4, name: 'CAS', version: 2 } as const;
const from = { lat: 14.2, lon: 121.3 };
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
		expect(await store.movePin(pin, from, to)).toBe(true);
		expect(movePin).toHaveBeenCalledWith({
			entityType: 'building',
			entityId: 4,
			baseVersion: 2,
			...to
		});
	});

	test('a proposal is not reported as a move', async () => {
		movePin.mockResolvedValue({ published: false, version: 2 });
		expect(await store.movePin(pin, from, to)).toBe(false);
		expect(store.canUndo).toBe(false);
	});

	test('a failed save is reported', async () => {
		movePin.mockRejectedValue(new Error('boom'));
		expect(await store.movePin(pin, from, to)).toBe(false);
	});

	test('undo and redo walk the move back and forth at the saved version', async () => {
		movePin.mockResolvedValueOnce({ published: true, version: 3 });
		await store.movePin(pin, from, to);

		movePin.mockResolvedValueOnce({ published: true, version: 4 });
		await store.undo();
		expect(movePin).toHaveBeenLastCalledWith({
			entityType: 'building',
			entityId: 4,
			baseVersion: 3,
			...from
		});
		expect([store.canUndo, store.canRedo]).toEqual([false, true]);

		movePin.mockResolvedValueOnce({ published: true, version: 5 });
		await store.redo();
		expect(movePin).toHaveBeenLastCalledWith({
			entityType: 'building',
			entityId: 4,
			baseVersion: 4,
			...to
		});
		expect([store.canUndo, store.canRedo]).toEqual([true, false]);
	});

	test('a new move clears redo and closing clears both', async () => {
		movePin.mockResolvedValue({ published: true, version: 3 });
		await store.movePin(pin, from, to);
		await store.undo();
		await store.movePin(pin, from, to);
		expect(store.canRedo).toBe(false);
		store.close();
		expect(store.canUndo).toBe(false);
	});

	test('a failed undo keeps the move on the stack', async () => {
		movePin.mockResolvedValueOnce({ published: true, version: 3 });
		await store.movePin(pin, from, to);
		movePin.mockRejectedValueOnce(new Error('conflict'));
		await store.undo();
		expect([store.canUndo, store.canRedo]).toEqual([true, false]);
	});
});
