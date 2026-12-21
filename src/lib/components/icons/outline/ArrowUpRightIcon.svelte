<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path d="M18 15V6H9" stroke-width={strokeWidth} stroke-linecap="square" stroke="currentColor" />
	<path
		d="M6.25 17.75L17 7"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
