<script lang="ts">
	import { getModalStore } from '#lib/utils/context.js';
	import PencilIcon from '#lib/components/icons/outline/PencilIcon.svelte';

	const { data }: { data: Record<string, unknown> } = $props();
	const modalStore = getModalStore();
</script>

<button
	class="fixed right-2 bottom-2 flex items-center gap-2 self-start rounded-full bg-pink-50 px-4 py-3 text-base shadow-sm hover:bg-pink-100"
	onclick={() => modalStore.openModal('modify-suggestion', data)}
>
	<PencilIcon size={24} />
	Suggest an edit
</button>
