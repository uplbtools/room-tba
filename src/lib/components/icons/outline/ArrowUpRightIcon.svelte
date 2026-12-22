<script lang="ts">
	import type { IconOptions } from '../types';
	const { size = 24, strokeWidth = 2 }: IconOptions = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path d="M18 15V6H9" stroke-width={strokeWidth} stroke-linecap="square" stroke="currentColor" />
	<path
		d="M6.25 17.75L17 7"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
