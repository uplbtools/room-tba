<script lang="ts">
	import Suggestions from '#lib/components/new/Suggestions.svelte';

	let suggestions = $state<ReturnType<typeof Suggestions>>();

	/** Enter in the search box (Search.svelte forwards it the same way). */
	export function pressEnter() {
		suggestions?.handleEnter();
	}

	export function pressArrow(direction: 1 | -1) {
		suggestions?.moveActive(direction);
	}

	export function clearActive() {
		suggestions?.clearActive();
	}
</script>

<Suggestions bind:this={suggestions} />
