<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M11 3.6665V8.24984H17.4167L19.25 5.95817L17.4167 3.6665H11Z"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M11 8.25V12.8333H4.58333L2.75 10.5417L4.58333 8.25H11Z"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M11 12.8335V18.3335H7.33331"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M11 18.3335H14.6667"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
