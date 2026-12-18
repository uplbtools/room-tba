<script lang="ts">
	import { getUserLocation } from '#lib/utils/context.js';
	import type { Marker as MapLibreMarker } from 'maplibre-gl';
	import { Marker } from 'svelte-maplibre';
	const userLocation = getUserLocation();

	let marker = $state<MapLibreMarker | undefined>();

	$effect(() => {
		marker?.setRotationAlignment('map');
	});
</script>

{#if userLocation.coords}
	<Marker lngLat={userLocation.coords} bind:marker>
		<div class="relative z-[70] grid h-4 w-4 place-items-center">
			{#if userLocation.heading !== null}
				<span
					class="user-location-cone pointer-events-none absolute top-1/2 left-1/2 h-18 w-18 -translate-1/2 rounded-full"
					style:--cone-rotation="{userLocation.heading}deg"
					aria-hidden="true"
				></span>
			{/if}
			<span class="user-location-pin relative h-4 w-4 rounded-full"></span>
		</div>
	</Marker>
{/if}

<style>
	.user-location-pin {
		background-color: #4285f4;
		border: 3px solid white;
		box-sizing: border-box;
		box-shadow: 0 0 4px rgba(0, 0, 0, 0.3);
	}

	.user-location-cone {
		background: conic-gradient(from -35deg, rgb(66 133 244 / 0.5) 0deg 70deg, transparent 70deg);
		mask-image: radial-gradient(circle, #000 15%, transparent 70%);
		rotate: var(--cone-rotation, 0deg);
		transition: rotate 200ms linear;
	}

	@media (prefers-reduced-motion: reduce) {
		.user-location-cone {
			transition: none;
		}
	}
</style>
