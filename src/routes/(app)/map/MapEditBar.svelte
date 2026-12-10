<script lang="ts">
	import Redo2 from '@lucide/svelte/icons/redo-2';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { getMapEditStore } from '#lib/utils/context.js';

	const mapEdit = getMapEditStore();

	function handleKeydown(event: KeyboardEvent) {
		if (!mapEdit.enabled || !(event.ctrlKey || event.metaKey)) return;
		if (event.target instanceof HTMLElement && event.target.closest('input, textarea')) return;
		const key = event.key.toLowerCase();
		if (key === 'y' || (key === 'z' && event.shiftKey)) mapEdit.redo();
		else if (key === 'z') mapEdit.undo();
		else return;
		event.preventDefault();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if mapEdit.enabled}
	<div
		class="pointer-events-auto absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-(--theme-surface,white) px-4 py-2 text-sm text-(--theme-text,black) shadow-lg sm:bottom-6"
		role="status"
	>
		<span class="font-semibold">Editing map</span>
		<button
			type="button"
			aria-label="Undo last pin move"
			disabled={!mapEdit.canUndo}
			class="disabled:opacity-40"
			onclick={mapEdit.undo}
		>
			<Undo2 size={18} aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label="Redo last pin move"
			disabled={!mapEdit.canRedo}
			class="disabled:opacity-40"
			onclick={mapEdit.redo}
		>
			<Redo2 size={18} aria-hidden="true" />
		</button>
		<button
			type="button"
			class="font-semibold text-(--theme-accent-text,#7b1113) underline"
			onclick={mapEdit.close}
		>
			Done
		</button>
	</div>
{/if}
