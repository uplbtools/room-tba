<script lang="ts">
	import Map from '@lucide/svelte/icons/map';
	import Satellite from '@lucide/svelte/icons/satellite';
	import type { MapType } from '#lib/stores/new/map/MapTypeStore.svelte.js';
	import { getMapTypeStore } from '#lib/utils/context.js';
	import '#lib/components/map-chrome/map-chrome.css';

	const mapType = getMapTypeStore();

	const OPTIONS = [
		{ value: 'street', label: 'Street', icon: Map },
		{ value: 'satellite', label: 'Satellite', icon: Satellite }
	] as const satisfies readonly { value: MapType; label: string; icon: unknown }[];
</script>

{#if mapType.satelliteAvailable}
	<div class="map-type-switch" role="group" aria-label="Map type">
		{#each OPTIONS as { value, label, icon: Icon } (value)}
			<button
				type="button"
				class="map-chrome-chip map-type-switch__option"
				class:map-chrome-chip--toggle-active={mapType.type === value}
				aria-pressed={mapType.type === value}
				onclick={() => mapType.set(value)}
			>
				<Icon size={13} aria-hidden="true" />
				{label}
			</button>
		{/each}
	</div>
{/if}

<style>
	.map-type-switch {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.map-type-switch__option {
		min-height: 2rem;
		height: 2rem;
	}
</style>
