<script lang="ts">
	import type { Snippet } from 'svelte';
	import './map-chrome.css';

	type Props = {
		type?: 'button' | 'submit';
		disabled?: boolean;
		ariaLabel?: string;
		ariaBusy?: boolean;
		title?: string;
		toolbar?: boolean;
		onclick?: () => void;
		children?: Snippet;
	};

	let {
		type = 'button',
		disabled = false,
		ariaLabel,
		ariaBusy = false,
		title,
		toolbar = false,
		onclick,
		children
	}: Props = $props();
</script>

<button
	{type}
	class="map-chrome-action-chip"
	class:map-chrome-action-chip--toolbar={toolbar}
	{disabled}
	{onclick}
	aria-label={ariaLabel}
	aria-busy={ariaBusy}
	title={title ?? ariaLabel}
>
	<span
		class="map-chrome-action-chip__inner inline-flex min-w-0 items-center justify-center gap-1 leading-[1.2]"
	>
		{@render children?.()}
	</span>
</button>

<style>
	.map-chrome-action-chip__inner :global(svg) {
		display: block;
		flex-shrink: 0;
		width: 14px;
		height: 14px;
	}
</style>
