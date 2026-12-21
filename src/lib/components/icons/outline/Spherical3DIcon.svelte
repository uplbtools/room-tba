<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 1.66667, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M17.5 10C17.5 14.1421 14.1421 17.5 10 17.5C5.85786 17.5 2.5 14.1421 2.5 10C2.5 5.85786 5.85786 2.5 10 2.5C14.1421 2.5 17.5 5.85786 17.5 10Z"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
	<path
		d="M2.53744 10.251C2.9149 11.5139 6.11201 12.5001 10.0002 12.5001C13.8667 12.5001 17.0498 11.5248 17.4563 10.272"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
	<path
		d="M9.50538 17.3532C8.36158 16.6646 7.5 13.6341 7.5 9.99998C7.5 6.17291 8.45549 3.01534 9.68985 2.55713"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
</svg>
