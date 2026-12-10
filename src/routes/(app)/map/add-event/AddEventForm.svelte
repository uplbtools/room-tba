<script lang="ts">
	import { isHttpError } from '@sveltejs/kit';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Form from '#lib/components/new/forms/Form.svelte';
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import Textarea from '#lib/components/new/forms/Textarea.svelte';
	import { addEvent } from '#lib/functions/events.remote.js';
	import { instantToCampusInput } from '#lib/utils/event/event-time.js';
	import { getAdminAuthStore, getMapStore, getToast } from '#lib/utils/context.js';

	const map = getMapStore();
	const toast = getToast();
	const adminAuthStore = getAdminAuthStore();
	const { body, meta } = addEvent.fields;

	const hour = 60 * 60 * 1000;
	const start = instantToCampusInput(new Date(Date.now() + hour));
	const end = instantToCampusInput(new Date(Date.now() + 2 * hour));
	body.startsAt.set(start);
	body.endsAt.set(end);
</script>

<div class="flex flex-col gap-3 p-6" {@attach () => map.startPickingPin()}>
	<h2 class="text-2xl font-semibold">Add an event</h2>
	<p class="text-sm text-neutral-700">
		Tap the map where it happens. {adminAuthStore.canPublish
			? 'It goes on the map right away.'
			: 'Editors review it before it goes on the map.'}
	</p>
	<Form
		{...addEvent.enhance(async (form) => {
			try {
				if (!(await form.submit())) return toast.show('Some fields need fixing', 'error');
				const result = addEvent.result;
				toast.show(result?.published ? 'Added to the map.' : "Thanks, we'll review it.", 'success');
				await goto(result?.id ? resolve(`map/events/${result.id}`) : resolve('map'));
			} catch (e) {
				toast.show(isHttpError(e) ? e.body.message : "Couldn't send it.", 'error');
			}
		})}
	>
		{#if adminAuthStore.isLoggedIn}
			<Input {...meta.submitterName.as('hidden', adminAuthStore.displayName ?? '')} />
		{:else}
			<InputField>
				<label for="submitter-name">What is your name?</label>
				<Input {...meta.submitterName.as('text')} id="submitter-name" />
				<InputIssues issues={meta.submitterName.issues()} />
			</InputField>
		{/if}
		<InputField>
			<label for="event-title">Event name</label>
			<Input {...body.title.as('text')} id="event-title" />
			<InputIssues issues={body.title.issues()} />
		</InputField>
		<InputField>
			<label for="event-starts">Starts</label>
			<Input {...body.startsAt.as('datetime-local')} id="event-starts" />
			<InputIssues issues={body.startsAt.issues()} />
		</InputField>
		<InputField>
			<label for="event-ends">Ends</label>
			<Input {...body.endsAt.as('datetime-local')} id="event-ends" />
			<InputIssues issues={body.endsAt.issues()} />
		</InputField>
		<InputField>
			<label for="event-description">Description</label>
			<Textarea id="event-description" {...body.description.as('text')} />
		</InputField>
		{#if map.draftPin}
			<Input {...body.lat.as('hidden', map.draftPin.lat)} />
			<Input {...body.lon.as('hidden', map.draftPin.lon)} />
		{/if}
		<InputIssues issues={body.lat.issues()} />
	</Form>
</div>
