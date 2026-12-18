<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import type { EntityPhoto } from '#lib/utils/entity/entity-photos.js';
	import { buildingLandmarkImages } from '#lib/utils/landmark-images.js';

	type Props = {
		/** Contributor-uploaded photos, stored in R2. Always shown first. */
		photos?: EntityPhoto[];
		/** Legacy single photo field used by older cached rows. */
		imageUrl?: string | null;
		name: string;
		lat?: number | null;
		lon?: number | null;
		/** Cached Street View lookup (migration 0052). Null means no coverage. */
		panoId?: string | null;
		/** Capture month, "2026-02". Some campus imagery is a decade old. */
		captured?: string | null;
	};

	const { photos, imageUrl, name, lat, lon, panoId, captured }: Props = $props();

	const images = $derived(
		buildingLandmarkImages({
			name,
			photos,
			imageUrl,
			lat,
			lon,
			panoId,
			googleKey: PUBLIC_GOOGLE_MAPS_API_KEY,
			captured
		})
	);

	let index = $state(0);
	// Panels are reused across buildings; a stale index past the end of a
	// shorter gallery would render nothing.
	$effect(() => {
		void name;
		index = 0;
	});

	const current = $derived(images[Math.min(index, images.length - 1)]);

	/** "2026-02" reads as a date, not a version. */
	const capturedLabel = $derived.by(() => {
		if (!captured || current?.source !== 'street-view') return null;
		const [year, month] = captured.split('-');
		if (!year) return null;
		if (!month) return year;
		const date = new Date(Number(year), Number(month) - 1, 1);
		return Number.isNaN(date.getTime())
			? captured
			: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
	});

	const prev = () => {
		index = (index - 1 + images.length) % images.length;
	};
	const next = () => {
		index = (index + 1) % images.length;
	};
</script>

{#if current}
	<figure class="m-0">
		<div class="relative">
			<img
				class="entity-image"
				src={current.src}
				alt={current.alt}
				width="640"
				height="360"
				loading="lazy"
				decoding="async"
				referrerpolicy="strict-origin-when-cross-origin"
			/>
			{#if images.length > 1}
				<button
					type="button"
					class="building-photo__nav absolute top-1/2 left-1.5 flex size-7 [translate:0_-50%] cursor-pointer items-center justify-center rounded-full border-none p-0 focus-visible:outline-offset-1"
					onclick={prev}
					aria-label="Previous photo of {name}"
				>
					<ChevronLeft size={18} aria-hidden="true" />
				</button>
				<button
					type="button"
					class="building-photo__nav absolute top-1/2 right-1.5 flex size-7 [translate:0_-50%] cursor-pointer items-center justify-center rounded-full border-none p-0 focus-visible:outline-offset-1"
					onclick={next}
					aria-label="Next photo of {name}"
				>
					<ChevronRight size={18} aria-hidden="true" />
				</button>
				<span
					class="building-photo__counter absolute right-1.5 bottom-2 rounded-lg px-1.5 py-[0.0625rem] text-[0.6875rem]/[1.4]"
					aria-live="polite"
				>
					{index + 1}/{images.length}
				</span>
			{/if}
		</div>
		{#if current.credit || capturedLabel}
			<figcaption
				class="building-photo__credit flex flex-wrap justify-between gap-[0.4rem] px-[0.1rem] pt-1 pb-0 text-[0.6875rem]/[1.3]"
			>
				{#if current.creditUrl}
					<a href={current.creditUrl} target="_blank" rel="noopener noreferrer">
						{current.credit}
					</a>
				{:else if current.credit}
					<span>{current.credit}</span>
				{/if}
				{#if capturedLabel}
					<!-- The capture date matters here: campus imagery ranges from 2015 to 2026,
					     and a decade-old photo of a since-renovated building misleads. -->
					<span class="whitespace-nowrap">{capturedLabel}</span>
				{/if}
			</figcaption>
		{/if}
	</figure>
{/if}

<style>
	.building-photo__nav {
		background-color: hsla(0, 0%, 100%, 0.85);
		color: var(--theme-text, hsl(0, 0%, 20%));
		box-shadow: 0 1px 4px hsla(0, 0%, 0%, 0.3);
	}

	.building-photo__nav:hover {
		background-color: var(--theme-surface, white);
	}

	.building-photo__nav:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.building-photo__counter {
		background-color: hsla(0, 0%, 0%, 0.55);
		color: white;
	}

	.building-photo__credit {
		color: var(--theme-text-muted, #6b6265);
	}

	.building-photo__credit a {
		color: inherit;
	}
</style>
