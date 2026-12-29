<script lang="ts">
	import { fade } from 'svelte/transition';
	// import { modalContentDismiss, modalContentReveal, overlayFade } from '#lib/utils/motion.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import { MediaQuery } from 'svelte/reactivity';
	// import LandingModal from './LandingModal.svelte';
	// import ScheduleModal from './ScheduleModal.svelte';
	// import LeaderboardModal from './LeaderboardModal.svelte';
	// import CoverageModal from './CoverageModal.svelte';
	// import ChangelogModal from './ChangelogModal.svelte';
	// import AnnouncementsModal from './AnnouncementsModal.svelte';
	// import ProposalReviewPanel from '../ProposalReviewPanel.svelte';
	// import StudentOrgsModal from './StudentOrgsModal.svelte';
	// import SettingsModal from './SettingsModal.svelte';
	// import JeepneyRouteModal from './JeepneyRouteModal.svelte';
	// import PrivacyModal from './PrivacyModal.svelte';
	// import OfflineMapsModal from './OfflineMapsModal.svelte';
	// import IconButton from '#lib/components/IconButton.svelte';
	// import X from '@lucide/svelte/icons/x';
	import { getEscapeActions, getModalStore } from '#lib/utils/context.js';
	// import LandingModal from './LandingModal.svelte';
	// import ModalContent from './ModalContent.svelte';
	// import { circIn, circOut } from 'svelte/easing';
	import ModifySuggestionModal from './ModifySuggestionModal.svelte';
	import LandingModal from './LandingModal.svelte';
	import ModalContent from './ModalContent.svelte';
	import CoverageModal from '../modal/CoverageModal.svelte';
	import LeaderboardModal from '../modal/LeaderboardModal.svelte';
	import ChangelogModal from '../modal/ChangelogModal.svelte';
	import EditorToolsModal from '../modal/EditorToolsModal.svelte';
	import AnnouncementsModal from '../modal/AnnouncementsModal.svelte';
	import FeedbackPanel from '../modal/FeedbackPanel.svelte';
	import HotlinesModal from '../modal/HotlinesModal.svelte';
	import SavedPlacesModal from '../modal/SavedPlacesModal.svelte';
	import EntityHistoryModal from '../modal/EntityHistoryModal.svelte';

	// const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	let modalContentEl = $state<HTMLDivElement | null>(null);
	let overlayCloseReady = $state(false);

	const modalStore = getModalStore();
	const escapeActionStack = getEscapeActions();

	$effect(() => {
		if (!modalStore.open) {
			overlayCloseReady = false;
			return;
		}
		overlayCloseReady = false;
		const frame = requestAnimationFrame(() => {
			overlayCloseReady = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	// const modalAriaLabel = $derived.by(() => {
	// 	if (modalStore.type === 'landing') return undefined;
	// 	if (modalStore.type === 'schedule-expand') return 'Room schedule';
	// 	if (modalStore.type === 'leaderboard') return 'Contributor leaderboard';
	// 	if (modalStore.type === 'coverage') return 'Campus data coverage';
	// 	if (modalStore.type === 'changelog') return "What's new";
	// 	if (modalStore.type === 'announcements') return 'Announcements';
	// 	if (modalStore.type === 'review') return 'Review suggested edits';
	// 	if (modalStore.type === 'student-orgs') return 'Student organizations';
	// 	if (modalStore.type === 'settings') return 'Settings';
	// 	if (modalStore.type === 'jeepney-route') return 'Jeepney route';
	// 	if (modalStore.type === 'editor-tools') return 'Editor tools';
	// 	if (modalStore.type === 'privacy') return 'Privacy policy';
	// 	if (modalStore.type === 'offline-maps') return 'Offline maps';
	// 	return 'Dialog';
	// });

	function closeDialog() {
		escapeActionStack.trigger();
	}

	function handleOverlayClick() {
		if (!overlayCloseReady) return;
		closeDialog();
	}

	$effect(() => {
		if (!modalStore.open || !modalContentEl) return;
		return trapFocus(modalContentEl, {
			onEscape: closeDialog
		});
	});
</script>

{#if modalStore.open}
	<div
		class="pointer-events-auto fixed top-1/2 left-1/2 z-50 box-border flex h-dvh w-full -translate-x-1/2 -translate-y-1/2 items-center justify-center p-3"
	>
		<button
			type="button"
			class="absolute inset-0 -z-100 h-full w-full cursor-pointer bg-black/50 backdrop-blur-xs"
			aria-label="Close dialog"
			onclick={handleOverlayClick}
			// transition:fade={overlayFade(reducedMotion.current)}
			in:fade|global={{
				duration: 150
			}}
			out:fade|global={{
				duration: 150
			}}
		></button>
		<!-- <div
			bind:this={modalContentEl}
			class="modal-content {modalStore.type === 'landing'
				? 'landing-modal-container'
				: modalStore.type === 'leaderboard' || modalStore.type === 'coverage'
					? 'leaderboard-modal-container'
					: modalStore.type === 'changelog' ||
						  modalStore.type === 'announcements' ||
						  modalStore.type === 'review'
						? 'modal-content--large'
						: modalStore.type === 'settings' ||
							  modalStore.type === 'jeepney-route' ||
							  modalStore.type === 'editor-tools' ||
							  modalStore.type === 'privacy' ||
							  modalStore.type === 'offline-maps'
							? 'modal-content--reading'
							: ''}"
			id="modal-content"
			role="dialog"
			aria-modal="true"
			aria-labelledby={modalStore.type === 'landing'
				? 'landing-modal-title'
				: modalStore.type === 'leaderboard'
					? 'leaderboard-modal-title'
					: modalStore.type === 'coverage'
						? 'coverage-modal-title'
						: undefined}
			aria-label={modalAriaLabel}
			in:fly={modalContentReveal(reducedMotion.current)}
			out:fly={modalContentDismiss(reducedMotion.current)}
		> -->
		{#if modalStore.type === 'modify-suggestion'}
			<ModifySuggestionModal />
		{:else if modalStore.type === 'landing'}
			<LandingModal />
		{:else if modalStore.type === 'coverage'}
			<ModalContent className="max-w-2xl"><CoverageModal /></ModalContent>
		{:else if modalStore.type === 'changelog'}
			<ModalContent className="flex max-w-2xl flex-col p-6"><ChangelogModal /></ModalContent>
		{:else if modalStore.type === 'announcements'}
			<ModalContent className="flex max-w-2xl flex-col overflow-y-auto p-6"
				><AnnouncementsModal /></ModalContent
			>
		{:else if modalStore.type === 'leaderboard'}
			<ModalContent className="max-w-2xl"><LeaderboardModal /></ModalContent>
		{:else if modalStore.type === 'editor-tools'}
			<ModalContent className="min-h-0 max-w-md" label="Editor tools"
				><EditorToolsModal /></ModalContent
			>
		{:else if modalStore.type === 'feedback'}
			<ModalContent
				className="flex max-w-xl flex-col gap-3 overflow-y-auto p-6"
				label="Send feedback"
			>
				<h2 class="text-xl font-semibold">Send feedback</h2>
				<FeedbackPanel />
			</ModalContent>
		{:else if modalStore.type === 'saved-places'}
			<ModalContent className="flex max-w-xl flex-col gap-4 overflow-y-auto p-6"
				><SavedPlacesModal /></ModalContent
			>
		{:else if modalStore.type === 'hotlines'}
			<ModalContent className="flex max-w-xl flex-col gap-4 overflow-y-auto p-6"
				><HotlinesModal /></ModalContent
			>
		{:else if modalStore.type === 'entity-history'}
			<ModalContent className="flex max-w-xl flex-col"><EntityHistoryModal /></ModalContent>
			<!-- <ModalContent>Lorem ipsums dolor</ModalContent> -->
		{/if}
	</div>
{/if}

<style>
	:global(hr) {
		margin: 1rem 0;
		border-width: 2px;
		border-color: var(--theme-border, hsl(0, 0%, 90%));
		border-style: solid;
	}
	:global(mark) {
		background-color: var(--theme-accent-soft, hsl(5, 53%, 90%));
	}
	.review-modal-scroll {
		min-height: 0;
		flex: 1 1 auto;
		overflow-y: auto;
		padding: 0.5rem 0.75rem 0.25rem;
	}

	.modal-content {
		position: relative;
		flex: 0 1 64rem;
		max-height: 90dvh;
		min-height: 0;
		background-color: var(--theme-surface, white);
		z-index: inherit;
		border-radius: 1rem;
		padding: 0.5rem;
		display: flex;
		flex-flow: column nowrap;
		overflow: hidden;
		:global(.modal-content__close-icon) {
			position: absolute;
			right: 0.25rem;
			top: 0.25rem;
			z-index: 1;
			background-color: var(--theme-surface, #fff);
		}
	}
	/* Task-focused dialogs (review queue, changelog) take most of the screen. */
	.modal-content--large {
		flex: 0 1 72rem;
		width: 100%;
		height: min(90dvh, 56rem);
	}
	/* Settings/route dialogs cap at a readable measure so lines stay short. */
	.modal-content--reading {
		flex: 0 1 38rem;
	}
	.leaderboard-modal-container {
		flex: 0 1 32rem;
	}
	.landing-modal-container {
		flex: 0 1 48rem;
		width: 100%;
		max-height: min(92dvh, 52rem);
		padding: 0;
		overflow: hidden;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	@media only screen and (max-width: 31.25rem) {
		.modal-content {
			padding: 0.25rem;
		}
		.landing-modal-container {
			padding: 0;
		}
	}
	.overlay {
		all: unset;
		width: 100%;
		height: 100%;
		inset: 0;
		position: absolute;
		background-color: hsla(0, 0%, 8%, 0.42);
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
		cursor: pointer;
	}

	.overlay:focus-visible {
		outline: 2px solid white;
		outline-offset: -4px;
	}
</style>
