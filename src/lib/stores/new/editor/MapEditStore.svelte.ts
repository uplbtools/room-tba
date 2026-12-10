import { isHttpError } from '@sveltejs/kit';
import { movePin } from '#lib/functions/pins.remote.js';
import type ToastStore from '../ui/ToastStore.svelte.js';

export type PinTarget = {
	entityType: 'building' | 'dorm' | 'organization' | 'place';
	id: number;
	name: string;
	version: number;
};

type Coords = { lat: number; lon: number };
type Move = { pin: PinTarget; from: Coords; to: Coords };

export default class MapEditStore {
	constructor(
		private canEdit: () => boolean,
		private toast: ToastStore
	) {}

	private on = $state(false);
	private busy = false;
	private undoStack = $state<Move[]>([]);
	private redoStack = $state<Move[]>([]);

	get enabled() {
		return this.on && this.canEdit();
	}

	get canUndo() {
		return this.undoStack.length > 0;
	}

	get canRedo() {
		return this.redoStack.length > 0;
	}

	toggle = () => {
		if (this.enabled) this.close();
		else this.on = true;
	};

	close = () => {
		this.on = false;
		this.undoStack = [];
		this.redoStack = [];
	};

	movePin = async (pin: PinTarget, from: Coords, to: Coords) => {
		const version = await this.save(pin, to, `${pin.name} moved.`);
		if (version === null) return false;
		this.undoStack.push({ pin: { ...pin, version }, from, to });
		this.redoStack = [];
		return true;
	};

	undo = () => this.replay(this.undoStack, this.redoStack, 'from', 'moved back');

	redo = () => this.replay(this.redoStack, this.undoStack, 'to', 'moved');

	private replay = async (source: Move[], sink: Move[], side: 'from' | 'to', done: string) => {
		const move = source.at(-1);
		if (!move || this.busy) return;
		this.busy = true;
		try {
			const version = await this.save(move.pin, move[side], `${move.pin.name} ${done}.`);
			if (version === null) return;
			source.pop();
			sink.push({ ...move, pin: { ...move.pin, version } });
		} finally {
			this.busy = false;
		}
	};

	/** The version after a published move, or null when it didn't publish. */
	private save = async (pin: PinTarget, to: Coords, done: string) => {
		try {
			const result = await movePin({
				entityType: pin.entityType,
				entityId: pin.id,
				baseVersion: pin.version,
				...to
			});
			this.toast.show(result.published ? done : "Thanks, we'll review it.", 'success');
			return result.published ? result.version : null;
		} catch (e) {
			this.toast.show(isHttpError(e) ? e.body.message : `${pin.name} failed to save.`, 'error');
			return null;
		}
	};
}
