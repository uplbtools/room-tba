<script lang="ts">
	import { getModalStore } from '#lib/utils/context.js';

	let {
		updatedAt,
		label = 'Last updated',
		lastEditedBy,
		entityType,
		entityId,
		entityName
	}: {
		updatedAt?: string | null;
		label?: string;
		lastEditedBy?: string | null;
		entityType?: string;
		entityId?: number;
		entityName?: string | null;
	} = $props();

	const modalStore = getModalStore();

	const formatted = $derived.by(() => {
		if (!updatedAt) return null;
		const date = new Date(updatedAt);
		if (Number.isNaN(date.getTime())) return null;
		return date.toLocaleString(undefined, {
			dateStyle: 'medium',
			timeStyle: 'short'
		});
	});

	const attribution = $derived.by(() => {
		const name = lastEditedBy?.trim();
		return name ? ` by ${name}` : '';
	});
</script>

{#if formatted || (entityType && entityId)}
	<p class="entity-last-updated mx-0 mt-[0.35rem] mb-0 text-[0.8rem]/[1.3]">
		{#if formatted}{label}: {formatted}{attribution}.{/if}
		{#if entityType && entityId}
			<button
				type="button"
				class="entity-last-updated__history -mx-1.5 -my-3.5 inline-block cursor-pointer border-none px-1.5 py-3.5 underline"
				onclick={() =>
					modalStore.openModal('entity-history', { entityType, entityId, name: entityName })}
				>Edit history</button
			>
		{/if}
	</p>
{/if}

<style>
	.entity-last-updated {
		color: var(--text-muted, var(--theme-text-muted, #64748b));
	}

	.entity-last-updated__history {
		background: none;
		font: inherit;
		color: inherit;
	}
</style>
