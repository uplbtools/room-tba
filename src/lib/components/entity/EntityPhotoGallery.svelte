<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { EntityPhoto } from '#lib/utils/entity/entity-photos.js';
	type Props = {
		name: string;
		photos?: EntityPhoto[];
		imageUrl?: string | null;
		alt?: string;
	};

	type GalleryImage = {
		src: string;
		alt: string;
		attributionName: string | null;
		attributionProfileUrl: string | null;
	};

	let { name, photos = [], imageUrl = null, alt = name }: Props = $props();

	const images = $derived.by(() => {
		if (photos.length > 0) {
			return photos.map((photo): GalleryImage => ({
				src: photo.url,
				alt,
				attributionName: photo.attributionName,
				attributionProfileUrl: photo.attributionProfileUrl
			}));
		}
		return imageUrl
			? [
					{
						src: imageUrl,
						alt,
						attributionName: null,
						attributionProfileUrl: null
					}
				]
			: [];
	});

	let index = $derived.by(() => {
		void images;
		return 0;
	});

	const current = $derived(images[Math.min(index, images.length - 1)]);

	function previous() {
		index = (index - 1 + images.length) % images.length;
	}

	function next() {
		index = (index + 1) % images.length;
	}
</script>

{#if current}
	<figure class="m-0">
		<div class="relative">
			<img
				class="entity-image"
				src={current.src}
				alt={current.alt}
				width="800"
				height="450"
				loading="lazy"
				decoding="async"
				referrerpolicy="strict-origin-when-cross-origin"
			/>
			{#if images.length > 1}
				<button
					type="button"
					class="entity-photo-gallery__nav absolute top-1/2 left-1.5 flex size-7 [translate:0_-50%] cursor-pointer items-center justify-center rounded-full border-none p-0 focus-visible:outline-offset-1"
					onclick={previous}
					aria-label={`Previous photo of ${name}`}
				>
					<ChevronLeft size={18} aria-hidden="true" />
				</button>
				<button
					type="button"
					class="entity-photo-gallery__nav absolute top-1/2 right-1.5 flex size-7 [translate:0_-50%] cursor-pointer items-center justify-center rounded-full border-none p-0 focus-visible:outline-offset-1"
					onclick={next}
					aria-label={`Next photo of ${name}`}
				>
					<ChevronRight size={18} aria-hidden="true" />
				</button>
				<span
					class="entity-photo-gallery__counter absolute right-1.5 bottom-2 rounded-lg px-1.5 py-[0.0625rem] text-[0.6875rem]/[1.4]"
					aria-live="polite"
				>
					{index + 1}/{images.length}
				</span>
			{/if}
		</div>
		{#if current.attributionName}
			<figcaption
				class="entity-photo-gallery__credit flex flex-wrap gap-1 px-[0.1rem] pt-1 pb-0 text-[0.6875rem]/[1.3]"
			>
				Photo by
				{#if current.attributionProfileUrl}
					<a href={current.attributionProfileUrl} target="_blank" rel="noopener noreferrer"
						>{current.attributionName}</a
					>
				{:else}
					<span>{current.attributionName}</span>
				{/if}
			</figcaption>
		{/if}
	</figure>
{/if}

<style>
	.entity-photo-gallery__nav {
		background-color: hsla(0, 0%, 100%, 0.85);
		color: var(--theme-text, hsl(0, 0%, 20%));
		box-shadow: 0 1px 4px hsla(0, 0%, 0%, 0.3);
	}

	.entity-photo-gallery__nav:hover {
		background-color: var(--theme-surface, white);
	}

	.entity-photo-gallery__nav:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.entity-photo-gallery__counter {
		background-color: hsla(0, 0%, 0%, 0.55);
		color: white;
	}

	.entity-photo-gallery__credit {
		color: var(--theme-text-muted, #6b6265);
	}

	.entity-photo-gallery__credit a {
		color: inherit;
	}
</style>
