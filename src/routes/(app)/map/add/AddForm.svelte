<script lang="ts">
	import { isHttpError, type RemoteForm } from '@sveltejs/kit';
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Form from '#lib/components/new/forms/Form.svelte';
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import { getAdminAuthStore, getMapStore, getToast } from '#lib/utils/context.js';
	import { ADD_LABELS, type AddType } from './types.js';

	interface Props {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		remote: RemoteForm<any, { published: boolean; id: number | null }>;
		type: AddType;
		pin?: boolean;
		children: Snippet;
	}
	const { remote, type, pin = true, children }: Props = $props();

	const map = getMapStore();
	const toast = getToast();
	const adminAuthStore = getAdminAuthStore();
</script>

<div class="flex flex-col gap-3 p-6 pt-3" {@attach pin ? () => map.startPickingPin() : undefined}>
	<h2 class="text-2xl font-semibold">Add a {ADD_LABELS[type].toLowerCase()}</h2>
	<p class="text-sm text-neutral-700">
		{pin ? 'Tap the map where it is. ' : ''}{adminAuthStore.canPublish
			? 'It goes on the map right away.'
			: 'Editors review it before it goes on the map.'}
	</p>
	<Form
		{...remote.enhance(async (form) => {
			try {
				if (!(await form.submit())) return toast.show('Some fields need fixing', 'error');
				const result = remote.result;
				toast.show(result?.published ? 'Added to the map.' : "Thanks, we'll review it.", 'success');
				await goto(result?.id ? resolve(`map/${type}s/${result.id}`) : resolve('map'));
			} catch (e) {
				toast.show(isHttpError(e) ? e.body.message : "Couldn't send it.", 'error');
			}
		})}
	>
		{#if adminAuthStore.isLoggedIn}
			<Input {...remote.fields.meta.submitterName.as('hidden', adminAuthStore.displayName ?? '')} />
		{:else}
			<InputField>
				<label for="submitter-name">What is your name?</label>
				<Input {...remote.fields.meta.submitterName.as('text')} id="submitter-name" />
				<InputIssues issues={remote.fields.meta.submitterName.issues()} />
			</InputField>
		{/if}
		{@render children()}
		{#if pin}
			{#if map.draftPin}
				<Input {...remote.fields.body.lat.as('hidden', map.draftPin.lat)} />
				<Input {...remote.fields.body.lon.as('hidden', map.draftPin.lon)} />
			{/if}
			<InputIssues issues={remote.fields.body.lat.issues()} />
		{/if}
	</Form>
</div>
