<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M3.33333 7.50016V3.3335H7.5"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M12.5 3.3335H16.6667V7.50016"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M10 9.99984V16.6665M10 9.99984L4.16667 4.1665M10 9.99984L15.8333 4.1665"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
