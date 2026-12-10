<script lang="ts">
	import EntitySkeleton from '#lib/components/EntitySkeleton.svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating } from '$app/state';
	import InfoPanel from '#lib/components/new/InfoPanel.svelte';
	import OrgResult from './OrgResult.svelte';
	import { getOrgById } from '#lib/functions/organizations.remote.js';
	import { getMapStore, getSearchInfo } from '#lib/utils/context.js';
	import { onMount, untrack } from 'svelte';
	// import { onMount, untrack } from 'svelte';

	const { params } = $props();
	const searchInfo = getSearchInfo();
	const map = getMapStore();

	const org = $derived(getOrgById(params.id));

	afterNavigate(syncSearchView);

	onMount(async () => {
		if (navigating.type) return;
		await syncSearchView();
	});

	async function syncSearchView() {
		const orgRes = await org;
		if (orgRes.lon && orgRes.lat) {
			map.centerMarker([orgRes.lon, orgRes.lat]);
		}
		searchInfo.updateQuery({
			category: 'organization',
			type: 'result',
			value: orgRes.name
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
		<OrgResult organization={await org} />
	</svelte:boundary>
</InfoPanel>
