<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { startFeedbackQueue } from '#lib/stores/feedback-queue.svelte.js';

	onMount(startFeedbackQueue);

	const { children } = $props();
</script>

{@render children()}
