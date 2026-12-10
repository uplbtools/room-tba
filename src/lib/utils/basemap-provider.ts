/**
 * Which basemap actually served the tiles (#885), so the attribution names the
 * right vendor.
 *
 * Deliberately a plain module rather than a `.svelte.ts` rune: `maptiler-key`
 * imports this, and `maptiler-key` is covered by the bun unit suite, which has
 * no Svelte compiler. Svelte consumers subscribe instead.
 */
export type BasemapProvider = 'openfreemap' | 'osm-raster';

let current: BasemapProvider = 'openfreemap';
const listeners = new Set<(provider: BasemapProvider) => void>();

export function setBasemapProvider(provider: BasemapProvider): void {
	if (provider === current) return;
	current = provider;
	for (const listener of listeners) listener(provider);
}

export function getBasemapProvider(): BasemapProvider {
	return current;
}

/** Subscribe to provider changes. Returns an unsubscribe function. */
export function onBasemapProviderChange(listener: (provider: BasemapProvider) => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
