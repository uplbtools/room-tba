<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import MapEntityPin from '#lib/components/map/MapEntityPin.svelte';
	import PinGlyph from '#lib/components/map/PinGlyph.svelte';
	import { isPlaceLandmark } from '#lib/constants/content/categories/place.js';
	import { getMapPlacesData } from '#lib/functions/places.remote.js';
	import { getMapStore, getSearchInfo } from '#lib/utils/context.js';
	import { hasLocation } from '#lib/utils/map/marker.js';
	import StoreIcon from '#lib/components/icons/solid/StoreIcon.svelte';
	import FlagIcon from '#lib/components/icons/solid/FlagIcon.svelte';

	interface Props {
		placePinFilter: 'all' | 'landmark' | 'establishment' | 'none';
		zoomLevel: number;
	}

	const { placePinFilter, zoomLevel }: Props = $props();
	const map = getMapStore();
	const searchInfo = getSearchInfo();
	const placesQuery = getMapPlacesData();
	await placesQuery;
	const places = $derived(placesQuery.current ?? []);

	const filteredPlaces = $derived.by(() => {
		// if (!loaded || placePinFilter === 'none') return [];
		return places.filter(
			(place) =>
				place.lat != null &&
				place.lon != null &&
				(placePinFilter === 'all' ||
					(placePinFilter === 'landmark') === isPlaceLandmark(place.category))
		);
	});

	function handleMarkerClick(place: (typeof filteredPlaces)[number]) {
		return async () => {
			await goto(resolve(`map/places/${place.id}`));
			if (place.lon && place.lat) {
				map.centerMarker([place.lon, place.lat]);
			}
		};
	}
</script>

{#each filteredPlaces as place (`place:${place.id}`)}
	{#if hasLocation(place) && (map.withinZoom(zoomLevel) || searchInfo.isActiveMarker(place.name, 'place'))}
		<!-- /* poiPinsVisible || sponsoredPlacePins.has(place.name) || */ /* searchInfo.category === 'place' && searchInfo.inputValue === place.name */ -->
		{#if place.lon && place.lat}
			<!-- {@const centralHoverPreview = shouldShowEntityHoverPreview()}
			{@const previewSuppressed =
				centralHoverPreview && isPlaceHoverPreview(entityHoverPreviewStore.entity, place.id)}
			{@const pinSponsorId = sponsoredPlacePins.get(place.name)} -->
			<MapEntityPin
				label={place.name}
				tone={isPlaceLandmark(place.category) ? 'landmark' : 'establishment'}
				active={searchInfo.isActiveMarker(place.name, 'place')}
				dimmed={searchInfo.hasActiveResult()}
				lngLat={[place.lon, place.lat]}
				target={{ entityType: 'place', id: place.id, name: place.name, version: place.version }}
				onclick={handleMarkerClick(place)}
			>
				{#if isPlaceLandmark(place.category)}
					<FlagIcon size={16} />
				{:else}
					<StoreIcon size={16} />
				{/if}
			</MapEntityPin>
		{/if}
	{/if}
{/each}
