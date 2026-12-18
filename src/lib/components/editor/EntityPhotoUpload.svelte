<script lang="ts">
	import { MAX_ENTITY_PHOTOS, type EntityPhoto } from '#lib/utils/entity/entity-photos.js';
	import ImageUpload from './ImageUpload.svelte';

	type Props = {
		photos?: EntityPhoto[];
		prefix?: string;
		endpoint?: string;
		disabled?: boolean;
		inputId?: string;
		label?: string;
		onuploaded?: (url: string) => void;
	};

	let {
		photos = $bindable([]),
		prefix = 'uploads',
		endpoint = '/api/uploads/editor-photo',
		disabled = false,
		inputId = 'entity-photo-upload',
		label = 'Photos (optional)',
		onuploaded
	}: Props = $props();

	const slotCount = $derived(Math.min(MAX_ENTITY_PHOTOS, Math.max(1, photos.length + 1)));

	function updatePhoto(index: number, url: string | null) {
		const next = [...photos];
		if (url) {
			next[index] = {
				url,
				attributionName: null,
				attributionProfileUrl: null
			};
		} else {
			next.splice(index, 1);
		}
		photos = next;
	}
</script>

<div class="grid gap-2">
	<p class="entity-photo-upload__label m-0 text-[0.875rem] font-[650]">{label}</p>
	<p class="entity-editor-muted entity-photo-upload__hint">
		Add up to {MAX_ENTITY_PHOTOS} photos. Use a JPEG, PNG, or WebP up to 5 MB each.
	</p>
	<div class="grid gap-2.5">
		{#each Array.from({ length: slotCount }) as _, index (index)}
			<div class="min-w-0">
				<ImageUpload
					inputId={`${inputId}-${index + 1}`}
					label={`Photo ${index + 1}`}
					{prefix}
					{endpoint}
					value={photos[index]?.url ?? null}
					{disabled}
					onValueChange={(url) => updatePhoto(index, url)}
					{onuploaded}
				/>
				{#if photos[index]?.attributionName}
					<p class="entity-photo-upload__credit mx-0 -mt-0.5 mb-0 text-[0.6875rem]">
						Photo by
						{#if photos[index]?.attributionProfileUrl}
							<a
								href={photos[index].attributionProfileUrl}
								target="_blank"
								rel="noopener noreferrer">{photos[index].attributionName}</a
							>
						{:else}
							<span>{photos[index].attributionName}</span>
						{/if}
					</p>
				{/if}
			</div>
		{/each}
	</div>
</div>

<style>
	.entity-photo-upload__label {
		color: var(--theme-text-2, #3d3437);
	}

	/* .entity-editor-muted (entity-editor.css) also sets margin on this element. */
	.entity-photo-upload__hint {
		margin: 0;
	}

	.entity-photo-upload__credit {
		color: var(--theme-text-muted, #6b6265);
	}

	.entity-photo-upload__credit a {
		color: inherit;
	}
</style>
