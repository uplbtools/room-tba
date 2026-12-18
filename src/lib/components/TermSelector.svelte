<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import { termFullLabel } from '#lib/utils/term/term-label.js';
	import { formatTermDateRange } from '#lib/utils/term/term-calendar.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { portal } from '#lib/utils/portal.js';
	import { getTermStore } from '#lib/utils/context.js';
	import {
		registerEphemeralOverlayDismisser,
		openEphemeralOverlay
	} from '#lib/utils/overlay-stack.js';
	import type { TermWithCount } from '#lib/utils/types.js';
	import './map-chrome/map-chrome.css';

	type Props = {
		variant?: 'chip' | 'inline';
	};

	const { variant = 'chip' }: Props = $props();
	const termStore = getTermStore();

	let open = $state(false);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);
	let panelStyle = $state('');

	onMount(() => {
		const onOpenRequest = () => {
			if (!open) toggleOpen();
		};
		window.addEventListener('room-tba:open-term-picker', onOpenRequest);
		const unregisterDismiss = registerEphemeralOverlayDismisser(() => {
			open = false;
		});
		return () => {
			window.removeEventListener('room-tba:open-term-picker', onOpenRequest);
			unregisterDismiss();
		};
	});

	const active = $derived(termStore.activeTerm);

	const activeChipLabel = $derived(active ? termFullLabel(active) : 'Term');

	const activeDateRange = $derived(active ? formatTermDateRange(active) : null);

	function updatePanelPosition() {
		if (!open || !triggerEl) return;
		const rect = triggerEl.getBoundingClientRect();
		const width = Math.min(24 * 16, window.innerWidth - 16);
		const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);

		const gap = 6;
		const margin = 8;
		const panelHeight = panelEl?.offsetHeight ?? 0;

		const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
		const spaceAbove = rect.top - gap - margin;

		let top: number;
		if (panelHeight > spaceBelow && spaceAbove > spaceBelow) {
			top = Math.max(margin, rect.top - gap - panelHeight);
		} else {
			top = rect.bottom + gap;
			const maxTop = window.innerHeight - margin - panelHeight;
			if (panelHeight > 0 && top > maxTop) {
				top = Math.max(margin, maxTop);
			}
		}

		panelStyle = `left: ${left}px; top: ${top}px; width: ${width}px;`;
	}

	$effect(() => {
		if (!open) return;
		updatePanelPosition();
		const handleLayout = () => updatePanelPosition();
		window.addEventListener('resize', handleLayout);
		window.addEventListener('scroll', handleLayout, true);
		return () => {
			window.removeEventListener('resize', handleLayout);
			window.removeEventListener('scroll', handleLayout, true);
		};
	});

	function toggleOpen() {
		if (!open) {
			openEphemeralOverlay(() => {
				open = true;
				queueMicrotask(updatePanelPosition);
			});
			return;
		}
		open = false;
	}

	function closePanel() {
		open = false;
	}

	function selectTerm(term: TermWithCount) {
		termStore.setTerm(term.id);
		closePanel();
	}

	$effect(() => {
		if (!open || !panelEl) return;
		return trapFocus(panelEl, { onEscape: closePanel });
	});

	function handleDocumentPointerDown(event: PointerEvent) {
		if (!open) return;
		const target = event.target;
		if (!(target instanceof Node)) return;
		if (triggerEl?.contains(target)) return;
		if (panelEl?.contains(target)) return;
		closePanel();
	}
</script>

<svelte:window onpointerdown={handleDocumentPointerDown} />

{#if termStore.terms.length > 0}
	{#if variant === 'inline'}
		<div
			class="term-inline relative flex flex-wrap items-center gap-2 rounded-lg px-2.5 py-2"
			title={active?.label ?? 'Academic term for class schedules'}
		>
			<span
				class="term-inline__label inline-flex items-center gap-1 text-[0.75rem] font-bold whitespace-nowrap"
			>
				<GraduationCap size={14} aria-hidden="true" />
				Schedule term
			</span>
			<button
				bind:this={triggerEl}
				type="button"
				class="term-inline__trigger inline-flex max-w-full min-w-0 flex-[1_1_12rem] cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.25 text-left focus-visible:-outline-offset-2"
				aria-expanded={open}
				aria-haspopup="listbox"
				aria-controls="term-picker-inline"
				aria-label={active?.label ?? 'Academic term for class schedules'}
				onclick={toggleOpen}
			>
				<span class="min-w-0 flex-auto truncate">{active?.label ?? 'Select term'}</span>
				<ChevronDown size={14} aria-hidden="true" />
			</button>
			{#if active && active.classCount > 0}
				<span class="term-inline__count text-[0.75rem] font-semibold whitespace-nowrap"
					>{active.classCount} classes campus-wide</span
				>
			{/if}
			{#if activeDateRange}
				<span class="term-inline__dates basis-full text-[0.6875rem] font-semibold"
					>{activeDateRange}</span
				>
			{/if}
			{#if open}
				<div
					bind:this={panelEl}
					id="term-picker-inline"
					class="term-picker-panel map-chrome-popover fixed z-[var(--z-chrome-popover,17)] box-border max-h-[min(16rem,calc(100vh-6rem))]"
					style={panelStyle}
					use:portal
					role="listbox"
					aria-label="Academic term for class schedules"
				>
					{#each termStore.terms as term (term.id)}
						{@const isActive = termStore.activeTermId === term.id}
						{@const dateRange = formatTermDateRange(term)}
						<button
							type="button"
							class="term-picker-option box-border flex w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 rounded-[0.625rem] px-2.5 py-2 text-left"
							class:term-picker-option--active={isActive}
							role="option"
							aria-selected={isActive}
							onclick={() => selectTerm(term)}
						>
							<span class="flex min-w-0 flex-auto flex-col gap-0.5">
								<span class="overflow-visible text-[0.8125rem]/[1.2] font-bold whitespace-normal"
									>{term.label}</span
								>
								{#if dateRange}
									<span class="term-picker-option__meta text-[0.6875rem] font-semibold"
										>{dateRange}</span
									>
								{/if}
							</span>
							{#if term.classCount > 0}
								<span
									class="term-picker-option__count flex-none text-right text-[0.6875rem] font-bold whitespace-nowrap"
									>{term.classCount}</span
								>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<div class="term-filter-chip relative mt-[0vh]">
			<button
				bind:this={triggerEl}
				type="button"
				class="term-filter-chip__button map-chrome-chip"
				aria-expanded={open}
				aria-haspopup="listbox"
				aria-controls="term-picker-chip"
				aria-label={active?.label ?? 'Academic term for class schedules'}
				title={active?.label ?? 'Academic term for class schedules'}
				onclick={toggleOpen}
			>
				<GraduationCap size={14} aria-hidden="true" />
				<span class="max-w-[11rem] truncate">{activeChipLabel}</span>
				<ChevronDown size={14} class="term-filter-chip__chevron" aria-hidden="true" />
			</button>
			{#if open}
				<div
					bind:this={panelEl}
					id="term-picker-chip"
					class="term-picker-panel map-chrome-popover fixed z-[var(--z-chrome-popover,17)] box-border max-h-[min(16rem,calc(100vh-6rem))]"
					style={panelStyle}
					use:portal
					role="listbox"
					aria-label="Academic term for class schedules"
				>
					{#each termStore.terms as term (term.id)}
						{@const isActive = termStore.activeTermId === term.id}
						{@const dateRange = formatTermDateRange(term)}
						<button
							type="button"
							class="term-picker-option box-border flex w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 rounded-[0.625rem] px-2.5 py-2 text-left"
							class:term-picker-option--active={isActive}
							role="option"
							aria-selected={isActive}
							onclick={() => selectTerm(term)}
						>
							<span class="flex min-w-0 flex-auto flex-col gap-0.5">
								<span class="overflow-visible text-[0.8125rem]/[1.2] font-bold whitespace-normal"
									>{term.label}</span
								>
								{#if dateRange}
									<span class="term-picker-option__meta text-[0.6875rem] font-semibold"
										>{dateRange}</span
									>
								{/if}
							</span>
							{#if term.classCount > 0}
								<span
									class="term-picker-option__count flex-none text-right text-[0.6875rem] font-bold whitespace-nowrap"
									>{term.classCount} {term.classCount === 1 ? 'class' : 'classes'}</span
								>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/if}
{/if}

<style>
	.term-filter-chip {
		flex: 0 0 auto;
		min-width: 0;
		max-width: min(100%, 15rem);
	}

	.term-filter-chip__button {
		cursor: pointer;
		max-width: 100%;
	}
	.term-filter-chip__button:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: -2px; /* chips row clips outward rings */
	}
	.term-inline__trigger:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.term-inline {
		border: 1px solid var(--theme-accent-border, hsl(5, 53%, 88%));
		background: var(--theme-accent-soft, hsl(5, 53%, 98%));
	}

	.term-inline__label {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.term-inline__trigger {
		border: 1px solid var(--theme-border, hsl(0, 0%, 82%));
		background: var(--theme-surface, white);
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--theme-text, hsl(0, 0%, 16%));
	}

	.term-inline__count {
		color: var(--theme-text-2, hsl(0, 0%, 42%));
	}

	.term-inline__dates {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	/* display, gap, padding and overflow compete with the unlayered
	   .map-chrome-popover rule in map-chrome.css, so they stay here. */
	.term-picker-panel {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.375rem;
		overflow-x: visible;
		overflow-y: auto;
	}

	.term-picker-option {
		border: 1px solid transparent;
		background: var(--theme-surface, hsl(0, 0%, 98%));
		font: inherit;
		transition:
			background-color 0.15s ease,
			border-color 0.15s ease;
	}

	.term-picker-option:hover,
	.term-picker-option:focus-visible {
		border-color: var(--theme-accent-border, hsl(5, 40%, 72%));
		background-color: var(--theme-accent-soft, hsl(5, 53%, 98%));
	}

	.term-picker-option--active {
		border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		background-color: var(--theme-accent-soft, hsl(5, 53%, 96%));
		color: var(--theme-accent-text, hsl(5, 53%, 22%));
	}

	.term-picker-option__meta {
		color: var(--theme-text-2, hsl(0, 0%, 45%));
	}

	.term-picker-option__count {
		color: var(--theme-text-2, hsl(0, 0%, 42%));
	}

	.term-picker-option--active .term-picker-option__count,
	.term-picker-option--active .term-picker-option__meta {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
</style>
