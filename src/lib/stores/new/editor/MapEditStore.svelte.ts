import { isHttpError } from '@sveltejs/kit';
import { movePin } from '#lib/functions/pins.remote.js';
import type ToastStore from '../ui/ToastStore.svelte.js';

export type PinTarget = {
	entityType: 'building' | 'dorm' | 'organization' | 'place';
	id: number;
	name: string;
	version: number;
};

export default class MapEditStore {
	constructor(
		private canEdit: () => boolean,
		private toast: ToastStore
	) {}

	private on = $state(false);

	get enabled() {
		return this.on && this.canEdit();
	}

	toggle = () => {
		this.on = !this.enabled;
	};

	close = () => {
		this.on = false;
	};

	movePin = async (pin: PinTarget, to: { lat: number; lon: number }) => {
		try {
			const result = await movePin({
				entityType: pin.entityType,
				entityId: pin.id,
				baseVersion: pin.version,
				...to
			});
			this.toast.show(
				result.published ? `${pin.name} moved.` : "Thanks, we'll review it.",
				'success'
			);
			return result.published;
		} catch (e) {
			this.toast.show(isHttpError(e) ? e.body.message : `${pin.name} failed to save.`, 'error');
			return false;
		}
	};
}
