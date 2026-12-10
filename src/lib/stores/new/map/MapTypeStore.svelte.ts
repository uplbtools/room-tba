import { PUBLIC_MAPTILER_KEY } from '$app/env/public';

export type MapType = 'street' | 'satellite';

export const MAP_TYPE_STORAGE_KEY = 'room-tba:map-type';

export default class MapTypeStore {
	type: MapType = $state('street');
	satelliteAvailable = Boolean(PUBLIC_MAPTILER_KEY?.trim());

	constructor() {
		if (typeof document === 'undefined') return;
		if (this.satelliteAvailable && localStorage.getItem(MAP_TYPE_STORAGE_KEY) === 'satellite') {
			this.type = 'satellite';
		}
	}

	public set(type: MapType) {
		this.type = type;
		if (type === 'street') localStorage.removeItem(MAP_TYPE_STORAGE_KEY);
		else localStorage.setItem(MAP_TYPE_STORAGE_KEY, type);
	}
}
