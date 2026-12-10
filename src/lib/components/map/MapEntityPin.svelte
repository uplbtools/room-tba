<script lang="ts">
	import Move from '@lucide/svelte/icons/move';
	import { cn } from 'cn';
	import type { Snippet } from 'svelte';
	import type { Marker as MapLibreMarker } from 'maplibre-gl';
	import { Marker } from 'svelte-maplibre';
	import { fade } from 'svelte/transition';
	import type { PinTarget } from '#lib/stores/new/editor/MapEditStore.svelte.js';
	import { getMapEditStore } from '#lib/utils/context.js';

	type EntityPinTone =
		'building' | 'dorm' | 'privateDorm' | 'organization' | 'office' | 'landmark' | 'establishment';
	type EntityPinSaveState = 'idle' | 'saving' | 'saved' | 'failed';

	type Props = {
		active?: boolean;
		children: Snippet;
		dimmed?: boolean;
		eventLinked?: boolean;
		label: string;
		labelVisible?: boolean;
		onclick?: (() => void) | undefined;
		/** Hide inline pin label while the shared EntityHoverPreview is shown for this pin. */
		previewSuppressed?: boolean;
		onpointerenter?: (event: PointerEvent) => void;
		onpointerleave?: (event: PointerEvent) => void;
		/** Editors can drag the pin while map edit is on. */
		target?: PinTarget;
		/** Paid placement at the sponsor's real location (docs/ad-policy.md);
		 * gold ring + always-visible "Sponsored" label. */
		sponsored?: boolean;
		tone?: EntityPinTone;
		/** Read mode: hover detail comes from EntityHoverPreview, not the pin label. */
		useCentralHoverPreview?: boolean;
		lngLat: [number, number];
	};

	let {
		active = false,
		children,
		dimmed = false,
		eventLinked = false,
		label,
		labelVisible = false,
		onclick,
		previewSuppressed = false,
		onpointerenter,
		onpointerleave,
		target,
		sponsored = false,
		tone = 'building',
		useCentralHoverPreview = false,
		lngLat: coords
	}: Props = $props();

	const mapEdit = getMapEditStore();
	let hovered = $state<boolean>(false);
	let editing = $state(false);
	let saveState = $state<EntityPinSaveState>('idle');
	let marker = $state<MapLibreMarker>();

	const editable = $derived(mapEdit.enabled && target !== undefined);

	$effect(() => {
		marker?.setDraggable(editable);
	});

	async function handleDragEnd({ lngLat: [lon, lat] }: { lngLat: [number, number] }) {
		editing = false;
		if (!target) return;
		saveState = 'saving';
		const moved = await mapEdit.movePin(target, { lat: coords[1], lon: coords[0] }, { lat, lon });
		saveState = moved ? 'saved' : 'failed';
		if (!moved) marker?.setLngLat(coords);
		setTimeout(() => (saveState = 'idle'), 1500);
	}

	const showPinLabel = $derived((labelVisible || active || sponsored) && !previewSuppressed);

	const statusLabel = $derived(
		saveState === 'saving'
			? 'Saving'
			: saveState === 'saved'
				? 'Saved'
				: saveState === 'failed'
					? 'Failed'
					: null
	);

	const showDragAffordance = $derived(
		editable && (hovered || editing || active || saveState !== 'idle')
	);
	const showExpandedPin = $derived(editable && showDragAffordance);

	// function handleKeydown(event: KeyboardEvent) {
	// 	if (!onclick || (event.key !== 'Enter' && event.key !== ' ')) return;
	// 	event.preventDefault();
	// 	onclick(event);
	// }
</script>

<Marker
	bind:marker
	lngLat={[coords[0], coords[1]]}
	{onclick}
	draggable={target !== undefined}
	ondragstart={() => (editing = true)}
	ondragend={handleDragEnd}
	class={cn(active && 'z-30', 'hover:z-30')}
	onmouseenter={() => (hovered = true)}
	onmouseleave={() => (hovered = false)}
>
	<button
		class="map-entity-pin"
		class:active
		class:building={tone === 'building'}
		class:dorm={tone === 'dorm'}
		class:private={tone === 'privateDorm'}
		class:organization={tone === 'organization'}
		class:office={tone === 'office'}
		class:landmark={tone === 'landmark'}
		class:establishment={tone === 'establishment'}
		class:central-hover-preview={useCentralHoverPreview}
		class:editable={showExpandedPin}
		class:editing
		class:dimmed={dimmed && !active && !hovered}
		class:event-linked={eventLinked}
		class:hovered
		class:preview-suppressed={previewSuppressed}
		class:saving={saveState === 'saving'}
		class:saved={saveState === 'saved'}
		class:failed={saveState === 'failed'}
		class:sponsored
		aria-label={sponsored ? `${label}, sponsored` : label}
		role={onclick ? 'button' : undefined}
		tabindex={onclick ? 0 : undefined}
		// onkeydown={handleKeydown}
		{onpointerenter}
		{onpointerleave}
		transition:fade={{ duration: 125 }}
	>
		<span class="pin-icon" aria-hidden="true">
			{@render children()}
		</span>
		{#if showDragAffordance}
			<span class="drag-handle" aria-hidden="true">
				<Move size={13} />
			</span>
		{/if}
		<div
			class="pin-label"
			class:active={showPinLabel}
			class:persistent={showPinLabel}
			aria-hidden="true"
		>
			{label}
			{#if sponsored}
				<span class="pin-status pin-sponsored">Sponsored</span>
			{/if}
			{#if statusLabel}
				<span class="pin-status">{statusLabel}</span>
			{/if}
		</div>
	</button>
</Marker>

<style>
	button.map-entity-pin {
		all: unset;
		position: relative;
		border: 2px solid white;
		border-radius: 50%;
		box-shadow: 0 2px 0.25rem rgba(0, 0, 0, 0.3);
		color: white;
		cursor: pointer;
		line-height: 0;
		padding: 0.25rem;
		transition:
			transform 0.2s,
			scale 1.5s;
	}

	.map-entity-pin.building {
		background-color: var(--theme-accent-fill, hsl(5, 53%, 32%));
	}

	.map-entity-pin.dorm {
		background-color: hsl(170, 50%, 35%);
	}

	.map-entity-pin.private {
		background-color: hsl(25, 70%, 50%);
	}

	.map-entity-pin.organization {
		background-color: hsl(265, 45%, 48%);
	}

	.map-entity-pin.office {
		background-color: hsl(208, 52%, 42%);
	}

	.map-entity-pin.landmark {
		background-color: hsl(34, 62%, 42%);
	}

	.map-entity-pin.establishment {
		background-color: hsl(334, 54%, 43%);
	}

	.map-entity-pin.active {
		z-index: 85;
	}

	.map-entity-pin.active::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		outline: 0.125rem solid var(--theme-accent-text, hsl(5, 53%, 40%));
		outline-offset: 0.125rem;
	}

	.map-entity-pin.dorm.active::before {
		outline-color: hsl(170, 50%, 45%);
	}

	.map-entity-pin.private.active::before {
		outline-color: hsl(25, 70%, 60%);
	}

	.map-entity-pin.organization.active::before {
		outline-color: hsl(265, 45%, 58%);
	}

	.map-entity-pin.office.active::before {
		outline-color: hsl(208, 52%, 52%);
	}

	.map-entity-pin.landmark.active::before {
		outline-color: hsl(34, 62%, 52%);
	}

	.map-entity-pin.establishment.active::before {
		outline-color: hsl(334, 54%, 53%);
	}

	.map-entity-pin:hover.organization {
		background-color: hsl(265, 45%, 58%);
	}

	.map-entity-pin:hover.office {
		background-color: hsl(208, 52%, 52%);
	}

	.map-entity-pin:hover.landmark {
		background-color: hsl(34, 62%, 52%);
	}

	.map-entity-pin:hover.establishment {
		background-color: hsl(334, 54%, 53%);
	}

	.map-entity-pin.active.organization .pin-label {
		background-color: hsl(265, 45%, 48%);
		color: white;
	}

	.map-entity-pin.active.office .pin-label {
		background-color: hsl(208, 52%, 42%);
		color: white;
	}

	.map-entity-pin.active.landmark .pin-label {
		background-color: hsl(34, 62%, 42%);
		color: white;
	}

	.map-entity-pin.active.establishment .pin-label {
		background-color: hsl(334, 54%, 43%);
		color: white;
	}

	.map-entity-pin.editable {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 999px;
		padding-right: 0.5rem;
		cursor: grab;
		touch-action: none;
	}

	.map-entity-pin.hovered {
		z-index: 82;
		transform: scale(1.08);
	}

	.map-entity-pin.editing {
		z-index: 92;
		cursor: grabbing;
		transform: scale(1.14);
	}

	.map-entity-pin.saving {
		outline: 0.16rem solid hsl(45, 94%, 47%);
		outline-offset: 0.15rem;
	}

	.map-entity-pin.saved {
		outline: 0.16rem solid hsl(145, 63%, 42%);
		outline-offset: 0.15rem;
	}

	.map-entity-pin.failed {
		outline: 0.16rem solid var(--theme-accent-border, hsl(0, 72%, 51%));
		outline-offset: 0.15rem;
	}

	.map-entity-pin.dimmed {
		opacity: 0.32;
		filter: grayscale(0.35);
	}

	.map-entity-pin.dimmed .pin-label {
		opacity: 0;
	}

	.map-entity-pin.dimmed:hover,
	.map-entity-pin.dimmed.active {
		opacity: 0.55;
	}

	.map-entity-pin.dimmed:not(.central-hover-preview):hover .pin-label,
	.map-entity-pin.dimmed.active .pin-label.persistent {
		opacity: 1;
	}

	.map-entity-pin.preview-suppressed .pin-label {
		opacity: 0;
	}

	.map-entity-pin.event-linked {
		box-shadow:
			0 0 0 0.22rem rgba(250, 204, 21, 0.8),
			0 2px 0.25rem rgba(0, 0, 0, 0.3);
	}

	/* Static gold ring — calm, no animation (editor UX rules). Elevated so
     neighboring pins don't bury the paid placement; active (85) still wins. */
	.map-entity-pin.sponsored {
		z-index: 84;
		box-shadow:
			0 0 0 0.22rem hsl(42, 65%, 52%),
			0 2px 0.25rem rgba(0, 0, 0, 0.3);
	}

	.pin-sponsored {
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-size: 0.625rem;
		color: hsl(42, 65%, 32%);
	}

	.map-entity-pin.dimmed.event-linked {
		opacity: 1;
		filter: none;
	}

	.map-entity-pin:hover.building {
		background-color: var(--theme-accent-fill, hsl(5, 53%, 40%));
	}

	.map-entity-pin:hover.dorm {
		background-color: hsl(170, 50%, 45%);
	}

	.map-entity-pin:hover.private {
		background-color: hsl(25, 70%, 60%);
	}

	.drag-handle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		line-height: 1;
		opacity: 0.92;
		pointer-events: none;
	}

	.pin-icon {
		display: inline-flex;
		line-height: 0;
	}

	.pin-label {
		position: absolute;
		bottom: calc(100% + 0.5rem);
		left: 50%;
		z-index: 1;
		width: max-content;
		border-radius: 0.5rem;
		background-color: var(--theme-surface, white);
		color: var(--theme-text, black);
		line-height: initial;
		opacity: 0;
		padding: 0.25rem 0.75rem;
		pointer-events: none;
		transition: opacity 0.2s;
		translate: -50% 0;
	}

	.map-entity-pin.active.building .pin-label {
		background-color: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: white;
	}

	.map-entity-pin.active.dorm .pin-label {
		background-color: hsl(170, 50%, 35%);
		color: white;
	}

	.map-entity-pin.active.private .pin-label {
		background-color: hsl(25, 70%, 50%);
		color: white;
	}

	.map-entity-pin:not(.preview-suppressed):hover .pin-label,
	.map-entity-pin .pin-label.active,
	.map-entity-pin .pin-label.persistent {
		opacity: 1;
	}

	.pin-status {
		margin-left: 0.5rem;
		border-left: 1px solid currentColor;
		font-size: 0.6875rem;
		opacity: 0.85;
		padding-left: 0.5rem;
	}

	@media (max-width: 48rem) {
		.pin-label {
			max-width: min(11rem, calc(100vw - 1.5rem));
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}
</style>
