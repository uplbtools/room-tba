<script lang="ts">
	import type { IconOptions } from '../types';
	const { height = 24, strokeWidth = 2, width = 24 }: IconOptions = $props();
</script>

<svg {width} {height} viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
	<title>Graduation Cap</title>
	<path
		d="M20.8831 8.34112L11.0414 12.8146C11.0151 12.8266 10.9849 12.8266 10.9586 12.8146L1.11697 8.34112C1.03881 8.30559 1.03881 8.19457 1.11697 8.15904L10.9586 3.68556C10.9849 3.67361 11.0151 3.67361 11.0414 3.68556L20.8831 8.15904C20.9612 8.19457 20.9612 8.30559 20.8831 8.34112Z"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path d="M4.58331 10.0833V14.2083" stroke-width={strokeWidth} stroke="currentColor" />
	<path
		d="M4.58331 14.2083C4.58331 16.2333 7.45615 17.8749 11 17.8749C11.9841 17.8749 12.9165 17.7483 13.75 17.5221"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<path
		d="M11 8.25L14.8974 10.4771C16.4552 11.3673 17.4167 13.024 17.4167 14.8183V18.3333"
		stroke-width={strokeWidth}
		stroke="currentColor"
	/>
	<ellipse cx="11" cy="8.24989" rx="2.29167" ry="1.28333" fill="#61595B" />
	<path d="M18.3333 16.5H16.5V19.7083H18.3333V16.5Z" fill="#61595B" stroke="currentColor" />
</svg>
