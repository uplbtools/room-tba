<script lang="ts">
	import Input from '#lib/components/new/forms/Input.svelte';
	import InputField from '#lib/components/new/forms/InputField.svelte';
	import InputIssues from '#lib/components/new/forms/InputIssues.svelte';
	import { getMapBuildingsData } from '#lib/functions/buildings.remote.js';
	import { addRoom } from '#lib/functions/rooms.remote.js';
	import AddForm from './AddForm.svelte';

	const { body } = addRoom.fields;
	const buildings = $derived(
		(await getMapBuildingsData()).toSorted((a, b) => a.buildingName.localeCompare(b.buildingName))
	);
</script>

<AddForm remote={addRoom} type="room" pin={false}>
	<InputField>
		<label for="room-building">Building</label>
		<select
			{...body.buildingId.as('number')}
			value={body.buildingId.value() ?? ''}
			id="room-building"
			class="border border-neutral-300 px-3 py-2"
		>
			<option value="" disabled>Pick one</option>
			{#each buildings as building (building.id)}
				<option value={building.id}>{building.buildingName}</option>
			{/each}
		</select>
		<InputIssues issues={body.buildingId.issues()} />
	</InputField>
	<InputField>
		<label for="room-code">Room code</label>
		<Input {...body.roomCode.as('text')} id="room-code" />
		<InputIssues issues={body.roomCode.issues()} />
	</InputField>
	<InputField>
		<label for="room-full-name">Full name, if it has one</label>
		<Input {...body.fullName.as('text')} id="room-full-name" />
	</InputField>
</AddForm>
