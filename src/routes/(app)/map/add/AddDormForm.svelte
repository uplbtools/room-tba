<script lang="ts">
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import { addDorm } from '#lib/functions/dorms.remote.js';
	import AddForm from './AddForm.svelte';

	const { body } = addDorm.fields;
</script>

<AddForm remote={addDorm} type="dorm">
	<InputField>
		<label for="dorm-name">Dorm name</label>
		<Input {...body.dormName.as('text')} id="dorm-name" />
		<InputIssues issues={body.dormName.issues()} />
	</InputField>
	<InputField>
		<label for="dorm-gender">Who can stay</label>
		<select
			{...body.gender.as('select')}
			id="dorm-gender"
			class="border border-neutral-300 px-3 py-2"
		>
			<option value="" disabled selected>Pick one</option>
			<option value="Male">Male</option>
			<option value="Female">Female</option>
			<option value="Co-ed">Co-ed</option>
		</select>
		<InputIssues issues={body.gender.issues()} />
	</InputField>
</AddForm>
