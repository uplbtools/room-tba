<script lang="ts">
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import Textarea from '#lib/components/new/forms/Textarea.svelte';
	import {
		PLACE_CATEGORIES,
		PLACE_CATEGORY_LABELS
	} from '#lib/constants/content/categories/place.js';
	import { addPlace } from '#lib/functions/places.remote.js';
	import AddForm from './AddForm.svelte';

	const { body } = addPlace.fields;
</script>

<AddForm remote={addPlace} type="place">
	<InputField>
		<label for="place-name">Place name</label>
		<Input {...body.name.as('text')} id="place-name" />
		<InputIssues issues={body.name.issues()} />
	</InputField>
	<InputField>
		<label for="place-category">Category</label>
		<select
			{...body.category.as('select')}
			id="place-category"
			class="border border-neutral-300 px-3 py-2"
		>
			<option value="" disabled selected>Pick one</option>
			{#each PLACE_CATEGORIES as category (category)}
				<option value={category}>{PLACE_CATEGORY_LABELS[category]}</option>
			{/each}
		</select>
		<InputIssues issues={body.category.issues()} />
	</InputField>
	<InputField>
		<label for="place-description">Description</label>
		<Textarea id="place-description" {...body.description.as('text')} />
	</InputField>
</AddForm>
