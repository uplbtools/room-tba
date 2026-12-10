<script lang="ts">
	import EntitySkeleton from '#lib/components/EntitySkeleton.svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating } from '$app/state';
	import InfoPanel from '#lib/components/new/InfoPanel.svelte';
	import { getDormById } from '#lib/functions/dorms.remote.js';
	import { getMapStore, getSearchInfo } from '#lib/utils/context.js';
	import { onMount, untrack } from 'svelte';
	import DormResult from './DormResult.svelte';
	// import { onMount, untrack } from 'svelte';

	const { params } = $props();
	const searchInfo = getSearchInfo();
	const map = getMapStore();

	const dorm = $derived(getDormById(params.id));

	afterNavigate(syncSearchView);

	onMount(async () => {
		if (navigating.type) return;
		await syncSearchView();
	});

	async function syncSearchView() {
		const dormRes = await dorm;
		if (dormRes.lon && dormRes.lat) {
			map.centerMarker([dormRes.lon, dormRes.lat]);
		}
		searchInfo.updateQuery({
			category: 'dorm',
			type: 'result',
			value: dormRes.dormName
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
		<DormResult dorm={await dorm} />
	</svelte:boundary>
</InfoPanel>
