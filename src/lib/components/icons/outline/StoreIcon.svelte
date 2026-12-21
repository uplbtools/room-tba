<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
	<path
		d="M18.3332 11V18.3333H3.6665V11"
		stroke-width={strokeWidth}
		stroke-linecap="square"
		stroke="currentColor"
	/>
	<path
		d="M11 10.9998C9.29642 10.9998 7.97833 9.50672 8.18963 7.81628L8.65106 4.12484L8.08256 8.67288C7.91639 10.0022 6.78633 10.9998 5.44663 10.9998C3.65448 10.9998 2.37655 9.26161 2.9111 7.55104L4.12502 3.6665H17.875L19.0889 7.55104C19.6235 9.26161 18.3456 10.9998 16.5534 10.9998C15.2137 10.9998 14.0837 10.0022 13.9175 8.67288L13.349 4.12484L13.8104 7.81628C14.0217 9.50672 12.7036 10.9998 11 10.9998Z"
		stroke-width={strokeWidth}
		stroke-linecap="round"
		stroke="currentColor"
	/>
</svg>
