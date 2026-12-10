<script lang="ts">
	import EntitySkeleton from '#lib/components/EntitySkeleton.svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating } from '$app/state';
	import { getBuildingById } from '#lib/functions/buildings.remote.js';
	import { getMapStore, getSearchInfo } from '#lib/utils/context.js';
	import { onMount } from 'svelte';
	import BuildingResult from './BuildingResult.svelte';
	import InfoPanel from '#lib/components/new/InfoPanel.svelte';

	const { params } = $props();
	const searchInfo = getSearchInfo();
	const map = getMapStore();

	const building = $derived(getBuildingById(params.id));

	afterNavigate(syncSearchView);

	onMount(async () => {
		if (navigating.type) return;
		await syncSearchView();
	});

	async function syncSearchView() {
		const buildingRes = await building;
		if (buildingRes.lon && buildingRes.lat) {
			map.centerMarker([buildingRes.lon, buildingRes.lat]);
		}
		searchInfo.updateQuery({
			category: 'building',
			type: 'result',
			value: buildingRes.buildingName
		});
	}
</script>

<InfoPanel>
	<svelte:boundary>
		{#snippet failed()}
			failed to load
		{/snippet}
		{#snippet pending()}
			<div class="p-6">
				<EntitySkeleton variant="detail" />
			</div>
		{/snippet}
		<BuildingResult building={await building} />
	</svelte:boundary>
</InfoPanel>
