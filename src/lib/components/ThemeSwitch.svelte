<script lang="ts">
	import Monitor from '@lucide/svelte/icons/monitor';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import type { ThemePreference } from '#lib/stores/new/ui/ThemeStore.svelte.js';
	import { getThemeStore } from '#lib/utils/context.js';
	import '#lib/components/map-chrome/map-chrome.css';

	const theme = getThemeStore();

	const OPTIONS = [
		{ value: 'system', label: 'System', icon: Monitor },
		{ value: 'light', label: 'Light', icon: Sun },
		{ value: 'dark', label: 'Dark', icon: Moon }
	] as const satisfies readonly { value: ThemePreference; label: string; icon: unknown }[];
</script>

<div class="theme-switch" role="group" aria-label="Appearance">
	{#each OPTIONS as { value, label, icon: Icon } (value)}
		<button
			type="button"
			class="map-chrome-chip theme-switch__option"
			class:map-chrome-chip--toggle-active={theme.preference === value}
			aria-pressed={theme.preference === value}
			onclick={() => theme.set(value)}
		>
			<Icon size={13} aria-hidden="true" />
			{label}
		</button>
	{/each}
</div>

<style>
	.theme-switch {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.theme-switch__option {
		min-height: 2rem;
		height: 2rem;
	}
</style>
