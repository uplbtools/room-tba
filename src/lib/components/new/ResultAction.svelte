<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from 'cn';

	interface Props {
		icon: Snippet;
		onclick?: (e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) => void;
		children: Snippet;
		variant?: 'primary' | 'secondary';
	}

	const { icon, onclick, children: text, variant = 'secondary' }: Props = $props();
</script>

<button
	class={cn(
		'group flex flex-1 cursor-pointer flex-col items-center gap-2 text-sm text-pink-600',
		variant === 'primary' ? 'font-bold' : ''
	)}
	{onclick}
>
	<div
		class={cn(
			'rounded-full p-2',
			variant === 'primary'
				? 'bg-pink-600 text-white group-hover:bg-pink-700'
				: 'bg-pink-50 text-pink-600 group-hover:bg-pink-100'
		)}
	>
		{@render icon()}
	</div>
	{@render text()}
</button>
