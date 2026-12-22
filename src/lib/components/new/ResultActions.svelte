<script lang="ts">
	import { Printer, Star } from '@lucide/svelte';
	import ResultAction from './ResultAction.svelte';
	import { copyTextToClipboard } from '#lib/utils/clipboard.js';
	import { onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getSavedPlacesStore, getToast, getUserLocation } from '#lib/utils/context.js';
	import { getGoogleMapsPinUrl } from '#lib/utils/google-maps-links.js';
	import { hasLocation } from '#lib/utils/map/marker.js';
	import { getTransitMapPath } from '#lib/utils/route/route-links.js';
	import SplitArrowIcon from '#lib/components/icons/outline/SplitArrowIcon.svelte';
	import GoogleIcon from '#lib/components/icons/outline/GoogleIcon.svelte';
	import CopyIcon from '../icons/solid/CopyIcon.svelte';
	import PrintIcon from '../icons/solid/PrintIcon.svelte';

	interface Props {
		data: { lon: number | null; lat: number | null } & Record<string, unknown>;
		name?: string;
		label?: string;
	}
	const toastStore = getToast();
	const userLocation = getUserLocation();
	const savedPlaces = getSavedPlacesStore();
	const props: Props = $props();
	const label = $derived(props.label ?? props.name);
	const saved = $derived(savedPlaces.isSaved(page.url.pathname));

	function recordView() {
		if (label) savedPlaces.record(page.url.pathname, label);
	}
	onMount(recordView);
	afterNavigate(recordView);
</script>

<div class="flex gap-1 py-3">
	{#if hasLocation(props.data)}
		{@const { lat, lon } = props.data}
		<ResultAction
			onclick={() => {
				userLocation.requestLocation();
				// goto(
				// 	`${resolve('/map/directions')}?${new URLSearchParams({ to: `${lat},${lon}`, name: props.name ?? '' })}`
				// );
			}}
		>
			{#snippet icon()}
				<SplitArrowIcon size={18} />
			{/snippet}
			Directions
		</ResultAction>
		<ResultAction
			onclick={() => {
				window.open(getGoogleMapsPinUrl(lat, lon, props.name), '_blank', 'noopener');
			}}
		>
			{#snippet icon()}
				<GoogleIcon size={18} />
			{/snippet}
			Google Maps
		</ResultAction>
		<ResultAction
			onclick={() => {
				window.open(getTransitMapPath({ lat, lon, name: props.name }), '_blank', 'noopener');
			}}
		>
			{#snippet icon()}
				<PrintIcon size={18} />
			{/snippet}
			Jeep map
		</ResultAction>
	{/if}

	{#if label}
		<ResultAction
			onclick={() => {
				const nowSaved = savedPlaces.toggle(page.url.pathname, label);
				toastStore.show(nowSaved ? 'Saved' : 'Removed from Saved', 'success');
			}}
		>
			{#snippet icon()}
				<Star size={18} fill={saved ? 'currentColor' : 'none'} />
			{/snippet}
			{saved ? 'Saved' : 'Save'}
		</ResultAction>
	{/if}
	<ResultAction
		onclick={async () => {
			try {
				await copyTextToClipboard(page.url.href);
				toastStore.show('Copied link successfully', 'success');
			} catch {
				toastStore.show('An error occurred', 'error');
			}
		}}
	>
		{#snippet icon()}
			<CopyIcon size={18} />
		{/snippet}
		Copy Link
	</ResultAction>
</div>
