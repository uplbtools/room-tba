<script lang="ts">
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { getAnnouncements } from '#lib/functions/announcements.remote.js';
	import { getAnnouncementsStore, getModalStore } from '#lib/utils/context.js';

	const announcementsStore = getAnnouncementsStore();
	const modalStore = getModalStore();
</script>

<svelte:boundary>
	{#snippet failed()}{/snippet}
	{@const notice = announcementsStore.bar(await getAnnouncements())}
	{#if notice}
		{@const critical = notice.severity === 'critical'}
		<div
			class="announcement-bar pointer-events-auto box-border flex items-center gap-2 self-stretch rounded-xl px-3 py-2"
			class:announcement-bar--update={!critical}
			role={critical ? 'alert' : 'status'}
		>
			{#if critical}
				<TriangleAlert size={16} aria-hidden="true" />
			{:else}
				<Megaphone size={16} aria-hidden="true" />
			{/if}
			<div class="flex min-w-0 flex-auto flex-wrap items-baseline gap-1.5">
				<span class="text-[0.8125rem]/[1.3] font-bold">{notice.title}</span>
				<span class="announcement-bar__body line-clamp-2 text-[0.75rem]/[1.35]">{notice.body}</span>
			</div>
			<button
				type="button"
				class="announcement-bar__more flex-none cursor-pointer rounded-md px-2 py-1 text-[0.75rem] font-bold focus-visible:outline-offset-1"
				onclick={() => modalStore.openModal('announcements')}
			>
				Details
			</button>
			<button
				type="button"
				class="announcement-bar__dismiss inline-flex flex-none cursor-pointer rounded-md border-none p-1 focus-visible:outline-offset-1"
				aria-label="Dismiss announcement"
				onclick={() => announcementsStore.dismiss(notice.id)}
			>
				<X size={16} aria-hidden="true" />
			</button>
		</div>
	{/if}
</svelte:boundary>

<style>
	.announcement-bar {
		background: var(--theme-accent-soft, hsl(0, 70%, 95%));
		color: var(--theme-accent-text, hsl(0, 55%, 22%));
		border: 2px solid var(--theme-accent-text, hsl(0, 60%, 45%));
	}

	.announcement-bar--update {
		background: var(--theme-blue-soft, hsl(210, 20%, 94%));
		color: var(--theme-text, hsl(0, 0%, 15%));
		border: 1px solid var(--theme-blue-border, hsl(210, 30%, 75%));
	}

	.announcement-bar--update .announcement-bar__body {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.announcement-bar--update .announcement-bar__more {
		border-color: var(--theme-blue-border, hsl(210, 30%, 75%));
	}

	.announcement-bar > :global(svg) {
		flex: 0 0 auto;
	}

	.announcement-bar__body {
		color: var(--theme-accent-text, hsl(0, 40%, 30%));
	}

	.announcement-bar__more {
		border: 1px solid var(--theme-accent-text, hsl(0, 60%, 45%));
		background: transparent;
		color: inherit;
	}

	.announcement-bar__dismiss {
		background: transparent;
		color: inherit;
	}

	.announcement-bar__more:focus-visible,
	.announcement-bar__dismiss:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(0, 60%, 30%));
	}
</style>
