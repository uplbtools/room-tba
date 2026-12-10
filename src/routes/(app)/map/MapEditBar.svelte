<script lang="ts">
	import { getMapEditStore } from '#lib/utils/context.js';

	const mapEdit = getMapEditStore();
</script>

{#if mapEdit.enabled}
	<div
		class="pointer-events-auto absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white px-4 py-2 text-sm shadow-lg sm:bottom-6"
		role="status"
	>
		<span class="font-semibold">Editing map</span>
		<button type="button" class="font-semibold text-red-900 underline" onclick={mapEdit.close}>
			Done
		</button>
	</div>
{/if}
