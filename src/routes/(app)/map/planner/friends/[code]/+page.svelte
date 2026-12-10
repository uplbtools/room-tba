<script lang="ts">
	import { page } from '$app/state';
	import GroupScreen from './GroupScreen.svelte';
</script>

<GroupScreen code={page.params.code ?? ''} />
