<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path d="M7.22049 11.1499L11.9462 13.8503" stroke-width={strokeWidth} stroke="currentColor" />
	<path
		d="M5 12.5C3.61929 12.5 2.5 11.3807 2.5 10C2.5 8.61929 3.61929 7.5 5 7.5C5.96613 7.5 6.80427 8.04804 7.22048 8.8502C7.39909 9.19441 7.5 9.58542 7.5 10C7.5 10.4146 7.39909 10.8056 7.22048 11.1498C6.80427 11.952 5.96613 12.5 5 12.5Z"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path
		d="M16.6667 5C16.6667 6.38071 15.5474 7.5 14.1667 7.5C13.2005 7.5 12.3624 6.95196 11.9462 6.1498C11.7676 5.80559 11.6667 5.41458 11.6667 5C11.6667 3.61929 12.786 2.5 14.1667 2.5C15.5474 2.5 16.6667 3.61929 16.6667 5Z"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path
		d="M16.6667 15C16.6667 16.3807 15.5474 17.5 14.1667 17.5C12.786 17.5 11.6667 16.3807 11.6667 15C11.6667 14.5854 11.7676 14.1944 11.9462 13.8502C12.3624 13.048 13.2005 12.5 14.1667 12.5C15.5474 12.5 16.6667 13.6193 16.6667 15Z"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path d="M11.9462 6.1499L7.22049 8.8503" stroke-width={strokeWidth} stroke="currentColor" />
</svg>
