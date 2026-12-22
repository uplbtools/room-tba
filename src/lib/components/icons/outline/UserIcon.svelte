<script lang="ts">
	import type { IconOptions } from '../types';
	const { size = 24, strokeWidth = 2 }: IconOptions = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M5 20V19C5 15.134 8.13401 12 12 12C15.866 12 19 15.134 19 19V20H5Z"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<circle cx="12" cy="7.75" r="4.25" stroke-width={strokeWidth} stroke="currentColor" />
</svg>
