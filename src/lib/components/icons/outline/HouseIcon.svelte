<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
	<title>Dorm Icon</title>
	<path
		d="M4.58334 7.1145V18.3332H17.4167V7.1145"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path
		d="M12.8334 18.3333V12.8333H9.16669V18.3333"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path
		d="M2.29166 8.75518L11 2.52075L19.7083 8.75518"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
