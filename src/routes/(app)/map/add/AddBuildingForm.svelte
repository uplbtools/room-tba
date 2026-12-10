<script lang="ts">
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import Textarea from '#lib/components/new/forms/Textarea.svelte';
	import { addBuilding } from '#lib/functions/buildings.remote.js';
	import AddForm from './AddForm.svelte';

	const { body } = addBuilding.fields;
</script>

<AddForm remote={addBuilding} type="building">
	<InputField>
		<label for="building-name">Building name</label>
		<Input {...body.buildingName.as('text')} id="building-name" />
		<InputIssues issues={body.buildingName.issues()} />
	</InputField>
	<InputField>
		<label for="building-directions">Directions</label>
		<Textarea id="building-directions" {...body.directions.as('text')} />
	</InputField>
</AddForm>
