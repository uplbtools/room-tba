<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import InfoPanel from '#lib/components/new/InfoPanel.svelte';
	import AddEventForm from '../add-event/AddEventForm.svelte';
	import AddBuildingForm from './AddBuildingForm.svelte';
	import AddDormForm from './AddDormForm.svelte';
	import AddOrganizationForm from './AddOrganizationForm.svelte';
	import AddPlaceForm from './AddPlaceForm.svelte';
	import AddRoomForm from './AddRoomForm.svelte';
	import { ADD_LABELS, ADD_TYPES } from './types.js';

	const type = $derived(ADD_TYPES.find((t) => t === page.url.searchParams.get('type')) ?? 'place');
</script>

<InfoPanel>
	<nav class="flex flex-wrap gap-2 px-6 pt-6" data-sveltekit-replacestate>
		{#each ADD_TYPES as t (t)}
			<a
				href={`${resolve('map/add')}?type=${t}`}
				aria-current={t === type ? 'page' : undefined}
				class="rounded-full px-3 py-1 text-sm {t === type
					? 'bg-ink text-page'
					: 'bg-neutral-100 hover:bg-neutral-200'}"
			>
				{ADD_LABELS[t]}
			</a>
		{/each}
	</nav>
	{#if type === 'place'}
		<AddPlaceForm />
	{:else if type === 'building'}
		<AddBuildingForm />
	{:else if type === 'dorm'}
		<AddDormForm />
	{:else if type === 'organization'}
		<AddOrganizationForm />
	{:else if type === 'room'}
		<AddRoomForm />
	{:else if type === 'event'}
		<AddEventForm />
	{/if}
</InfoPanel>
