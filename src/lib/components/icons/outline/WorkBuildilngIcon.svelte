<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
	<title>Work Building</title>
	<path
		d="M20.1666 17.4167H1.83331"
		stroke-width={strokeWidth}
		stroke-miterlimit="16"
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M18.3333 17.4166V7.33325H12.8333"
		stroke-width={strokeWidth}
		stroke-miterlimit="16"
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M12.8334 17.4167V3.66675H3.66669V17.4167"
		stroke-width={strokeWidth}
		stroke-miterlimit="16"
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M9.16665 8.25H7.33331"
		stroke-width={strokeWidth}
		stroke-miterlimit="16"
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M7.33331 11.9167H9.16665"
		stroke-width={strokeWidth}
		stroke-miterlimit="16"
		stroke-linecap="square"
		stroke="currentColor"
	/>
</svg>
