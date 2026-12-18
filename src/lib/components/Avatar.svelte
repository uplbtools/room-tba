<script lang="ts">
	import { nameInitials, nameColor } from '#lib/utils/avatar.js';

	type Props = {
		name: string;
		size?: number;
	};

	let { name, size = 28 }: Props = $props();

	const initials = $derived(nameInitials(name));
	const background = $derived(nameColor(name));
</script>

<span
	class="avatar inline-flex shrink-0 items-center justify-center rounded-full leading-none font-bold tracking-[0.02em] select-none"
	style:width={`${size}px`}
	style:height={`${size}px`}
	style:background
	style:font-size={`${Math.round(size * 0.4)}px`}
	role="img"
	aria-label={name}
	title={name}
>
	{initials}
</span>

<style>
	.avatar {
		color: white;
	}
</style>
