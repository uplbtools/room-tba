<script lang="ts">
	import { cn } from 'cn';
	import type { Snippet } from 'svelte';
	import { circIn, circOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';

	// script code
	interface Props {
		children: Snippet;
		className?: string;
		label?: string;
	}

	const { children, className, label }: Props = $props();
</script>

<div
	role={label ? 'dialog' : undefined}
	aria-modal={label ? 'true' : undefined}
	aria-label={label}
	class={cn(
		'pointer-events-auto max-h-[90%] min-h-96 shrink grow-0 basis-xl overflow-hidden rounded-xl bg-elevated',
		className
	)}
	in:scale|global={{
		opacity: 0,
		// y: 24,
		start: 0.95,
		duration: 300,
		easing: circOut
	}}
	out:scale|global={{
		duration: 200,
		// y: 0,
		opacity: 0,
		start: 0.95,
		easing: circIn
	}}
>
	{@render children()}
</div>

<style>
</style>
