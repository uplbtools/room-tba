<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 1.66667, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M3.75001 12.0833L12.5 3.33333C13.6506 2.18274 15.5161 2.18274 16.6667 3.33333C17.8173 4.48393 17.8173 6.34941 16.6667 7.5L7.91667 16.25L2.91667 17.0833L3.75001 12.0833Z"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
	<path d="M11.25 4.5835L15.4167 8.75016" stroke-width={strokeWidth} stroke="currentColor" />
</svg>
