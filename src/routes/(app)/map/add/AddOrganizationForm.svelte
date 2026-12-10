<script lang="ts">
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import Textarea from '#lib/components/new/forms/Textarea.svelte';
	import { ORG_CATEGORIES, ORG_CATEGORY_LABELS } from '#lib/constants/content/categories/org.js';
	import { getMapBuildingsData } from '#lib/functions/buildings.remote.js';
	import { addOrganization } from '#lib/functions/organizations.remote.js';
	import AddForm from './AddForm.svelte';

	const { body } = addOrganization.fields;
	const buildings = $derived(
		(await getMapBuildingsData()).toSorted((a, b) => a.buildingName.localeCompare(b.buildingName))
	);
</script>

<AddForm remote={addOrganization} type="organization">
	<InputField>
		<label for="org-name">Name</label>
		<Input {...body.name.as('text')} id="org-name" />
		<InputIssues issues={body.name.issues()} />
	</InputField>
	<InputField>
		<label for="org-category">Category</label>
		<select
			{...body.category.as('select')}
			id="org-category"
			class="border border-neutral-300 px-3 py-2"
		>
			<option value="" disabled selected>Pick one</option>
			{#each ORG_CATEGORIES as category (category)}
				<option value={category}>{ORG_CATEGORY_LABELS[category]}</option>
			{/each}
		</select>
		<InputIssues issues={body.category.issues()} />
	</InputField>
	<InputField>
		<label for="org-building">Building, or tap the map instead</label>
		<select
			{...body.buildingId.as('number')}
			value={body.buildingId.value() ?? ''}
			id="org-building"
			class="border border-neutral-300 px-3 py-2"
		>
			<option value="">None</option>
			{#each buildings as building (building.id)}
				<option value={building.id}>{building.buildingName}</option>
			{/each}
		</select>
		<InputIssues issues={body.buildingId.issues()} />
	</InputField>
	<InputField>
		<label for="org-description">Description</label>
		<Textarea id="org-description" {...body.description.as('text')} />
	</InputField>
</AddForm>
