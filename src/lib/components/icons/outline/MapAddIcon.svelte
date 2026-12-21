<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M3 17.5V6.5C3 5.11929 4.11929 4 5.5 4H7V15"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
	<path
		d="M18.4 4H17.6L16.6 6.6L14 7.6V8.4L16.6 9.4L17.6 12H18.4L19.4 9.4L22 8.4V7.6L19.4 6.6L18.4 4Z"
		fill="#8D1437"
	/>
	<path d="M11 7H7" stroke-width={strokeWidth} stroke-linecap="square" stroke="currentColor" />
	<path
		d="M20 15C20 17.3431 20 17.6569 20 20H5.5C4.11929 20 3 18.8807 3 17.5C3 16.1193 4.11929 15 5.5 15H7"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
