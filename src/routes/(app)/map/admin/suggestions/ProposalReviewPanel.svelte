<script lang="ts">
	import LoadingIndicator from '#lib/components/LoadingIndicator.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { buildFieldDiffs, type EntityNameResolver } from '#lib/utils/proposals/diff.js';
	import { getMapBuildingsData } from '#lib/functions/buildings.remote.js';
	import { getMapDormsData } from '#lib/functions/dorms.remote.js';
	import { getMapOrgsData } from '#lib/functions/organizations.remote.js';
	import { getMapPlacesData } from '#lib/functions/places.remote.js';
	import { getAdminAuthStore, getProposalsStore, getToast } from '#lib/utils/context.js';
	import type { ProposalEntityType } from '#lib/services/contribution/proposal-action.js';
	import { parseBundledRooms } from '#lib/utils/proposals/create-proposal-validation.js';
	import EntityEditorFormField from '#lib/components/editor/EntityEditorFormField.svelte';
	import EntityReviewActions from '#lib/components/editor/EntityReviewActions.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import { proposalPinChange } from '#lib/utils/proposals/proposal-pin.js';
	import {
		getReviewShortcutAction,
		stepIndex,
		REVIEW_SHORTCUT_HINTS
	} from '#lib/utils/proposals/review-shortcuts.js';
	import '#lib/components/editor/review-panel.css';
	import '#lib/components/editor/entity-editor.css';

	const adminAuthStore = getAdminAuthStore();
	const proposalsStore = getProposalsStore();
	const toastStore = getToast();

	const mapBuildings = getMapBuildingsData();

	const resolveEntityName: EntityNameResolver = (field, id) =>
		field === 'buildingId'
			? (mapBuildings.current?.find((b) => b.id === id)?.buildingName ?? null)
			: null;

	type ReviewAction = 'approve' | 'reject' | 'request-changes';
	/** Reject may carry a note; request-changes requires one. */
	type NoteAction = Exclude<ReviewAction, 'approve'>;

	const ACTION_LABELS: Record<NoteAction, string> = {
		reject: 'Reject',
		'request-changes': 'Request changes'
	};

	const NOTE_HINTS: Record<NoteAction, string> = {
		reject: 'Optional. The contributor sees this on their suggestion.',
		'request-changes': 'Required. Say what needs to change so the contributor can revise.'
	};

	function bundledRoomsSummary(
		entityType: ProposalEntityType,
		patch: Record<string, unknown>
	): string | null {
		if (entityType !== 'create_building') return null;
		const rooms = parseBundledRooms(patch);
		if (rooms.length === 0) return null;
		return `Will create the building and ${rooms.length} room${rooms.length === 1 ? '' : 's'} (${rooms.map((r) => r.roomCode).join(', ')})`;
	}

	function diffsFor(proposal: {
		currentValues?: Record<string, unknown> | null;
		proposedPatch: Record<string, unknown>;
	}) {
		return buildFieldDiffs(
			proposal.currentValues ?? null,
			proposal.proposedPatch,
			resolveEntityName
		);
	}

	function isStale(proposal: { currentVersion?: number | null; baseVersion: number }) {
		return proposal.currentVersion != null && proposal.currentVersion !== proposal.baseVersion;
	}

	function submittedOn(createdAt: string | Date | null | undefined) {
		if (!createdAt) return '';
		const date = new Date(createdAt);
		return Number.isNaN(date.getTime())
			? ''
			: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	let noteById = $state<Record<number, string>>({});
	let actingId = $state<number | null>(null);
	const selectedIds = new SvelteSet<number>();
	let batchRunning = $state(false);
	// Rows render collapsed. The body is kept out of the DOM until opened so a
	// 59-item queue does not mount 59 diff lists and textareas (#873).
	let openById = $state<Record<number, boolean>>({});
	// Which per-row action is awaiting a note + confirmation, if any.
	let pendingActionById = $state<Record<number, NoteAction | null>>({});
	let bulkAction = $state<NoteAction | null>(null);
	let bulkNote = $state('');

	// Which rows have their map preview open. Off by default: each preview is a
	// WebGL map, and browsers cap live contexts, so a 59-row queue must not mount
	// one per row.
	let previewOpenById = $state<Record<number, boolean>>({});

	/**
	 * Approving had no recovery path, and there is no un-approve endpoint —
	 * `editor_history` revert needs publish rights a reviewer may not have. So
	 * the undo window sits *before* the write: an approve is held locally for
	 * UNDO_WINDOW_MS and only then POSTed. Undo cancels a request that never
	 * left, which is a more reliable recovery than reverting a published row.
	 */
	const UNDO_WINDOW_MS = 7000;
	type HeldApproval = { id: number; label: string };
	let heldApproval = $state<HeldApproval | null>(null);
	let undoSecondsLeft = $state(0);
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let holdTicker: ReturnType<typeof setInterval> | undefined;

	// Same submitter's suggestions review as a set: one contributor filing many
	// near-identical room edits is the common shape of this queue (#873).
	const groups = $derived.by(() => {
		const bySubmitter = new Map<string, typeof proposalsStore.proposals>();
		for (const proposal of proposalsStore.proposals) {
			// A held approve is already "gone" to the reviewer; undo brings it back.
			if (heldApproval?.id === proposal.id) continue;
			const list = bySubmitter.get(proposal.submitterName) ?? [];
			list.push(proposal);
			bySubmitter.set(proposal.submitterName, list);
		}
		return [...bySubmitter].map(([submitterName, proposals]) => ({
			submitterName,
			proposals
		}));
	});

	/** Flat visible order — what J/K steps through. */
	const flatProposals = $derived(groups.flatMap((group) => group.proposals));
	let focusedIndex = $state<number | null>(null);
	const focusedProposal = $derived(
		focusedIndex === null ? null : (flatProposals[focusedIndex] ?? null)
	);

	// Approve a single proposal: POST + apply the published entity to local
	// state. No toast/refresh — callers (single action, batch) decide those.
	async function approveOne(id: number): Promise<{ ok: boolean; error?: string }> {
		const res = await fetch(`/api/admin/proposals/${id}/approve`, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ note: noteById[id] ?? '' })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) {
			return { ok: false, error: (data as { error?: string }).error };
		}
		for (const mapData of [getMapBuildingsData, getMapDormsData, getMapOrgsData, getMapPlacesData])
			void mapData().refresh();
		noteById[id] = '';
		return { ok: true };
	}

	/** Reject / request-changes for one proposal. Note comes from `note`. */
	async function reviewOne(
		id: number,
		action: NoteAction,
		note: string
	): Promise<{ ok: boolean; error?: string }> {
		const res = await fetch(`/api/admin/proposals/${id}/${action}`, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ note })
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) {
			return { ok: false, error: (data as { error?: string }).error };
		}
		return { ok: true };
	}

	function clearHoldTimers() {
		if (holdTimer) clearTimeout(holdTimer);
		if (holdTicker) clearInterval(holdTicker);
		holdTimer = undefined;
		holdTicker = undefined;
	}

	/** Send the held approve for real. Called by the timer, or early on flush. */
	async function commitHeldApproval() {
		const held = heldApproval;
		clearHoldTimers();
		if (!held) return;
		heldApproval = null;
		undoSecondsLeft = 0;

		actingId = held.id;
		try {
			const result = await approveOne(held.id);
			if (!result.ok) {
				toastStore.show(result.error ?? `Couldn't approve proposal #${held.id}.`, 'error');
			} else {
				selectedIds.delete(held.id);
			}
		} finally {
			actingId = null;
			await proposalsStore.refresh();
		}
	}

	function undoHeldApproval() {
		if (!heldApproval) return;
		clearHoldTimers();
		heldApproval = null;
		undoSecondsLeft = 0;
		toastStore.show('Approve undone. The suggestion is back in the queue.', 'info');
	}

	/** Hold an approve for the undo window instead of writing immediately. */
	async function holdApproval(id: number, label: string) {
		// One at a time: starting a second approve commits the first.
		if (heldApproval) await commitHeldApproval();

		heldApproval = { id, label };
		undoSecondsLeft = Math.ceil(UNDO_WINDOW_MS / 1000);
		holdTicker = setInterval(() => {
			undoSecondsLeft = Math.max(0, undoSecondsLeft - 1);
		}, 1000);
		holdTimer = setTimeout(() => void commitHeldApproval(), UNDO_WINDOW_MS);
	}

	// A pending approve must not be lost because the reviewer closed the queue or
	// the tab: flush it rather than silently dropping the contributor's edit.
	$effect(() => {
		const flush = () => {
			if (heldApproval) void commitHeldApproval();
		};
		window.addEventListener('beforeunload', flush);
		return () => {
			window.removeEventListener('beforeunload', flush);
			flush();
		};
	});

	async function runAction(id: number, action: ReviewAction) {
		if (action === 'approve') {
			const label = proposalsStore.proposals.find((p) => p.id === id)?.entityLabel ?? `#${id}`;
			await holdApproval(id, label);
			return;
		}
		actingId = id;
		try {
			const result = await reviewOne(id, action, noteById[id] ?? '');
			if (!result.ok) {
				toastStore.show(result.error ?? `Couldn't ${action} proposal #${id}.`, 'error');
				return;
			}
			selectedIds.delete(id);
			pendingActionById[id] = null;
			toastStore.show(
				action === 'reject' ? 'Proposal rejected.' : 'Sent back to contributor with notes.',
				'success'
			);
			noteById[id] = '';
			await proposalsStore.refresh();
		} finally {
			actingId = null;
		}
	}

	function focusRow(index: number | null) {
		focusedIndex = index;
		if (index === null) return;
		const proposal = flatProposals[index];
		if (!proposal) return;
		// Stepping onto a row reveals it: reviewing means reading the diff.
		openById[proposal.id] = true;
		queueMicrotask(() => {
			document
				.querySelector(`[data-proposal-row="${proposal.id}"]`)
				?.scrollIntoView({ block: 'nearest' });
		});
	}

	function handleShortcut(event: KeyboardEvent) {
		// Bare keys, so the guard inside getReviewShortcutAction keeps them out of
		// the note textarea and any other typing target.
		const action = getReviewShortcutAction(event);
		if (!action) return;

		if (action === 'undo') {
			if (!heldApproval) return;
			event.preventDefault();
			undoHeldApproval();
			return;
		}

		if (action === 'next' || action === 'previous') {
			event.preventDefault();
			focusRow(stepIndex(focusedIndex, flatProposals.length, action === 'next' ? 1 : -1));
			return;
		}

		const target = focusedProposal;
		if (!target || actingId === target.id) return;
		event.preventDefault();
		if (action === 'approve') {
			void runAction(target.id, 'approve');
		} else {
			// Reject opens the note step rather than firing immediately — a single
			// keypress must not destroy a contributor's work outright.
			openById[target.id] = true;
			pendingActionById[target.id] = 'reject';
		}
	}

	$effect(() => {
		window.addEventListener('keydown', handleShortcut);
		return () => window.removeEventListener('keydown', handleShortcut);
	});

	function toggleSelected(id: number) {
		if (selectedIds.has(id)) selectedIds.delete(id);
		else selectedIds.add(id);
	}

	const allSelected = $derived(
		proposalsStore.proposals.length > 0 &&
			proposalsStore.proposals.every((p) => selectedIds.has(p.id))
	);

	function toggleSelectAll() {
		if (allSelected) {
			selectedIds.clear();
		} else {
			for (const p of proposalsStore.proposals) selectedIds.add(p.id);
		}
	}

	function groupSelected(proposals: { id: number }[]) {
		return proposals.length > 0 && proposals.every((p) => selectedIds.has(p.id));
	}

	function toggleGroup(proposals: { id: number }[]) {
		if (groupSelected(proposals)) {
			for (const p of proposals) selectedIds.delete(p.id);
		} else {
			for (const p of proposals) selectedIds.add(p.id);
		}
	}

	// Run one action across every selected proposal. Each request can fail
	// independently (approve conflicts on 409), so aggregate outcomes and report
	// a summary rather than failing the whole batch on the first error.
	async function runBatch(action: ReviewAction) {
		const ids = [...selectedIds];
		if (ids.length === 0 || batchRunning) return;
		if (action === 'request-changes' && bulkNote.trim() === '') {
			toastStore.show('A note is required to request changes.', 'error');
			return;
		}
		batchRunning = true;
		let done = 0;
		let failed = 0;
		try {
			for (const id of ids) {
				const result =
					action === 'approve' ? await approveOne(id) : await reviewOne(id, action, bulkNote);
				if (result.ok) {
					done += 1;
					selectedIds.delete(id);
				} else {
					failed += 1;
				}
			}
		} finally {
			batchRunning = false;
			bulkAction = null;
			bulkNote = '';
			await proposalsStore.refresh();
		}
		const verb = action === 'approve' ? 'Approved' : action === 'reject' ? 'Rejected' : 'Sent back';
		toastStore.show(
			failed === 0
				? `${verb} ${done} proposal${done === 1 ? '' : 's'}.`
				: `${done} ${verb.toLowerCase()}, ${failed} failed (likely conflicts). Review the rest.`,
			failed === 0 ? 'success' : 'error'
		);
	}
</script>

{#snippet diffValue(text: string | null, id: number | undefined)}
	{text ?? '—'}{#if id != null}<small
			class="entity-review-diff-id ml-1 text-[0.6875rem] font-normal">#{id}</small
		>{/if}
{/snippet}

{#if adminAuthStore.canReview}
	<section class="entity-review-panel" aria-label="Edit proposals review queue">
		<div class="entity-review-heading">
			<strong>Suggested edits</strong>
			{#if proposalsStore.pendingCount > 0}
				<span class="entity-review-count">{proposalsStore.pendingCount} pending</span>
			{/if}
		</div>

		{#if proposalsStore.proposals.length > 0}
			<p class="entity-review-shortcuts m-0 mb-2 flex flex-wrap gap-x-2.5 gap-y-1 text-[0.75rem]">
				{#each REVIEW_SHORTCUT_HINTS as hint (hint.keys)}
					<span class="inline-flex items-center gap-1 whitespace-nowrap">
						<kbd class="rounded-sm px-[0.3rem] py-[0.05rem] text-[0.6875rem] font-bold"
							>{hint.keys}</kbd
						>
						{hint.description}
					</span>
				{/each}
			</p>
		{/if}

		{#if heldApproval}
			<div
				class="entity-review-undo mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-lg px-[0.6rem] py-[0.4rem] text-[0.8125rem]"
				role="status"
			>
				<span class="min-w-0">
					Approved <strong>{heldApproval.label}</strong>, publishing in {undoSecondsLeft}s
				</span>
				<div class="entity-review-undo-actions flex shrink-0 gap-1">
					<button
						type="button"
						class="cursor-pointer rounded-full px-[0.65rem] py-1"
						onclick={undoHeldApproval}>Undo</button
					>
					<button
						type="button"
						class="entity-review-undo-now cursor-pointer rounded-full px-[0.65rem] py-1"
						onclick={() => void commitHeldApproval()}
					>
						Publish now
					</button>
				</div>
			</div>
		{/if}

		{#if proposalsStore.loading}
			<p class="entity-review-empty">
				<LoadingIndicator label="Loading proposals…" />
			</p>
		{:else if proposalsStore.proposals.length === 0}
			<p class="entity-review-empty">There are no pending suggestions.</p>
		{:else}
			<div
				class="entity-review-batch mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-lg px-2 py-1.5"
			>
				<label
					class="entity-review-select-all inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-[0.8rem] font-semibold"
				>
					<input
						type="checkbox"
						checked={allSelected}
						onchange={toggleSelectAll}
						aria-label="Select all"
					/>
					Select all
					<span class="entity-review-selected-count font-medium">
						{selectedIds.size} selected
					</span>
				</label>
				<div class="entity-review-batch-actions flex flex-wrap gap-1">
					<button
						type="button"
						class="entity-review-batch-approve cursor-pointer rounded-full px-[0.6rem] py-[0.3rem] disabled:cursor-not-allowed disabled:opacity-50"
						disabled={selectedIds.size === 0 || batchRunning}
						onclick={() => runBatch('approve')}
					>
						{batchRunning && bulkAction === null ? 'Approving…' : 'Approve selected'}
					</button>
					<button
						type="button"
						class="cursor-pointer rounded-full px-[0.6rem] py-[0.3rem] disabled:cursor-not-allowed disabled:opacity-50"
						disabled={selectedIds.size === 0 || batchRunning}
						onclick={() => (bulkAction = 'request-changes')}
					>
						Request changes on selected
					</button>
					<button
						type="button"
						class="entity-review-batch-reject cursor-pointer rounded-full px-[0.6rem] py-[0.3rem] disabled:cursor-not-allowed disabled:opacity-50"
						disabled={selectedIds.size === 0 || batchRunning}
						onclick={() => (bulkAction = 'reject')}
					>
						Reject selected
					</button>
				</div>
			</div>

			{#if bulkAction}
				<div class="entity-review-bulk-note mb-2 rounded-lg p-2">
					<EntityEditorFormField
						label={`Note for ${selectedIds.size} selected`}
						inputId="proposal-bulk-note"
						hint={NOTE_HINTS[bulkAction]}
					>
						{#snippet control()}
							<textarea
								id="proposal-bulk-note"
								rows="2"
								bind:value={bulkNote}
								aria-describedby="proposal-bulk-note-hint"></textarea>
						{/snippet}
					</EntityEditorFormField>
					<div class="entity-review-actions">
						<button
							type="button"
							class={bulkAction === 'reject' ? 'reject' : ''}
							disabled={batchRunning ||
								(bulkAction === 'request-changes' && bulkNote.trim() === '')}
							onclick={() => bulkAction && runBatch(bulkAction)}
						>
							{batchRunning ? 'Working…' : `${ACTION_LABELS[bulkAction]} ${selectedIds.size}`}
						</button>
						<button
							type="button"
							disabled={batchRunning}
							onclick={() => {
								bulkAction = null;
								bulkNote = '';
							}}
						>
							Cancel
						</button>
					</div>
				</div>
			{/if}

			<ul class="entity-review-list max-h-[22rem]">
				{#each groups as group (group.submitterName)}
					<li class="flex flex-col gap-1">
						<div class="flex flex-wrap items-center justify-between gap-1 px-0.5 pt-0.5 pb-0">
							<label
								class="entity-review-select-all inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-[0.8rem] font-semibold"
							>
								<input
									type="checkbox"
									checked={groupSelected(group.proposals)}
									onchange={() => toggleGroup(group.proposals)}
									aria-label={`Select all ${group.proposals.length} suggestions from ${group.submitterName}`}
								/>
								<Avatar name={group.submitterName} size={20} />
								{group.submitterName}
							</label>
							<span class="entity-review-count">
								{group.proposals.length} suggestion{group.proposals.length === 1 ? '' : 's'}
							</span>
						</div>

						<ul class="entity-review-list entity-review-sublist max-h-[22rem]">
							{#each group.proposals as proposal (proposal.id)}
								{@const diffs = diffsFor(proposal)}
								{@const stale = isStale(proposal)}
								{@const pinChange = proposalPinChange(proposal)}
								<li
									class={[
										'entity-review-item',
										focusedProposal?.id === proposal.id && 'outline-offset-1'
									]}
									class:entity-review-item--focused={focusedProposal?.id === proposal.id}
									data-proposal-row={proposal.id}
								>
									<div class="entity-review-row flex min-w-0 items-start gap-1.5">
										<input
											type="checkbox"
											class="mt-[0.3rem] shrink-0"
											checked={selectedIds.has(proposal.id)}
											onchange={() => toggleSelected(proposal.id)}
											aria-label={`Select ${proposal.entityLabel} for batch review`}
										/>
										<details class="min-w-0 flex-1" bind:open={openById[proposal.id]}>
											<summary
												class="flex cursor-pointer flex-wrap items-baseline gap-x-1.5 gap-y-1 rounded-md px-0 py-0.5 focus-visible:outline-offset-2"
											>
												<span class="entity-review-entity">
													{proposal.entityLabel}
												</span>
												<span class="entity-review-summary-meta text-[0.75rem]">
													{proposal.entityType} · {diffs.length} field{diffs.length === 1
														? ''
														: 's'}
													{#if submittedOn(proposal.createdAt)}
														· {submittedOn(proposal.createdAt)}
													{/if}
												</span>
												{#if proposal.status === 'needs_changes'}
													<span
														class="entity-review-badge rounded-full px-[0.3125rem] py-0 text-[0.6875rem] font-bold"
														>needs changes</span
													>
												{/if}
												{#if stale}
													<span
														class="entity-review-badge stale rounded-full px-[0.3125rem] py-0 text-[0.6875rem] font-bold"
														>stale</span
													>
												{/if}
											</summary>

											{#if openById[proposal.id]}
												{#if stale}
													<p
														class="entity-review-stale mx-0 my-[0.35rem] rounded-md px-2 py-[0.35rem] text-[0.8rem] leading-[1.35]"
														role="alert"
													>
														Published data changed since this was submitted. Compare carefully,
														because approving may conflict.
													</p>
												{/if}

												<ul class="entity-review-changes">
													{#each diffs as diff (diff.field)}
														<li
															class="flex flex-wrap gap-x-2 gap-y-[0.15rem] text-[0.85rem] leading-[1.4]"
														>
															<span class="font-semibold">{diff.label}</span>
															<span class="inline-flex min-w-0 flex-wrap gap-[0.35rem]">
																<span
																	class={[
																		'entity-review-diff-old wrap-anywhere',
																		diff.before != null && 'line-through'
																	]}
																>
																	{#if proposal.currentValues == null && proposal.entityType.startsWith('create_')}
																		New entry
																	{:else}
																		{@render diffValue(diff.before, diff.beforeId)}
																	{/if}
																</span>
																<span aria-hidden="true">→</span>
																<span class="font-semibold wrap-anywhere">
																	{@render diffValue(diff.after, diff.afterId)}
																</span>
															</span>
														</li>
													{/each}
												</ul>

												{#if pinChange}
													<div class="mx-0 mt-1.5 mb-0">
														<button
															type="button"
															class="entity-review-preview-toggle cursor-pointer rounded-full px-[0.55rem] py-[0.2rem]"
															aria-expanded={previewOpenById[proposal.id] === true}
															onclick={() =>
																(previewOpenById[proposal.id] = !previewOpenById[proposal.id])}
														>
															{previewOpenById[proposal.id]
																? 'Hide map preview'
																: 'Show map preview'}
														</button>
														{#if previewOpenById[proposal.id]}
															<!-- Imported on open so maplibre stays out of the
                                   review modal's bundle for reviewers who never
                                   ask for a preview. -->
															{#await import('#lib/components/editor/ProposalPinPreview.svelte')}
																<p
																	class="entity-review-preview-loading mx-0 mt-1.5 mb-0 text-[0.8rem]"
																>
																	Loading map preview…
																</p>
															{:then previewModule}
																{@const Preview = previewModule.default}
																<Preview change={pinChange} label={proposal.entityLabel} />
															{:catch}
																<p
																	class="entity-review-preview-loading mx-0 mt-1.5 mb-0 text-[0.8rem]"
																>
																	Map preview couldn't load.
																</p>
															{/await}
														{/if}
													</div>
												{/if}

												{#if bundledRoomsSummary(proposal.entityType as ProposalEntityType, proposal.proposedPatch as Record<string, unknown>)}
													<p
														class="mx-0 mt-[0.35rem] mb-0 text-[0.85rem] leading-[1.35] font-semibold"
													>
														{bundledRoomsSummary(
															proposal.entityType as ProposalEntityType,
															proposal.proposedPatch as Record<string, unknown>
														)}
													</p>
												{/if}

												{#if proposal.submitterNote}
													<p
														class="entity-review-submitter-note mx-0 mt-1.5 mb-0 rounded-md px-2 py-[0.35rem] text-[0.8125rem] leading-[1.4]"
													>
														<strong>Note from {proposal.submitterName}:</strong>
														{proposal.submitterNote}
													</p>
												{/if}

												{#if proposal.status === 'needs_changes' && proposal.adminNote}
													<p class="entity-review-note">
														Previous note: {proposal.adminNote}
													</p>
												{/if}

												{#if pendingActionById[proposal.id]}
													{@const action = pendingActionById[proposal.id] as NoteAction}
													<EntityEditorFormField
														label={`Note to ${proposal.submitterName}`}
														inputId="proposal-note-{proposal.id}"
														hint={NOTE_HINTS[action]}
													>
														{#snippet control()}
															<textarea
																id="proposal-note-{proposal.id}"
																rows="2"
																bind:value={noteById[proposal.id]}
																aria-describedby="proposal-note-{proposal.id}-hint"></textarea>
														{/snippet}
													</EntityEditorFormField>
													<div class="entity-review-actions">
														<button
															type="button"
															class={action === 'reject' ? 'reject' : ''}
															disabled={actingId === proposal.id ||
																(action === 'request-changes' &&
																	(noteById[proposal.id] ?? '').trim() === '')}
															onclick={() => runAction(proposal.id, action)}
														>
															{actingId === proposal.id
																? 'Working…'
																: `Confirm ${ACTION_LABELS[action].toLowerCase()}`}
														</button>
														<button
															type="button"
															disabled={actingId === proposal.id}
															onclick={() => (pendingActionById[proposal.id] = null)}
														>
															Cancel
														</button>
													</div>
												{:else}
													<EntityReviewActions
														disabled={actingId === proposal.id}
														onapprove={() => runAction(proposal.id, 'approve')}
														onrequestChanges={() =>
															(pendingActionById[proposal.id] = 'request-changes')}
														onreject={() => (pendingActionById[proposal.id] = 'reject')}
													/>
												{/if}
											{/if}
										</details>
									</div>
								</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.entity-review-shortcuts {
		color: var(--theme-text-muted, hsl(0, 0%, 42%));
	}

	.entity-review-shortcuts kbd {
		border: 1px solid var(--theme-border, hsl(0, 0%, 80%));
		border-bottom-width: 2px;
		background: var(--theme-surface, hsl(0, 0%, 98%));
		font-family: inherit;
		color: var(--theme-text-2, hsl(0, 0%, 28%));
	}

	.entity-review-undo {
		border: 1px solid hsl(140, 40%, 70%);
		background: hsl(140, 50%, 96%);
		color: hsl(140, 60%, 18%);
	}

	.entity-review-undo-actions button {
		border: 1px solid hsl(140, 35%, 55%);
		background: var(--theme-surface, white);
		color: hsl(140, 60%, 20%);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 700;
	}

	.entity-review-undo-actions button:hover {
		background: hsl(140, 45%, 94%);
	}

	.entity-review-undo-actions .entity-review-undo-now {
		border-color: var(--theme-border, hsl(0, 0%, 80%));
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}

	.entity-review-item--focused {
		border-radius: 6px;
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 40%));
	}

	.entity-review-preview-toggle {
		border: 1px solid var(--theme-border, hsl(0, 0%, 78%));
		background: var(--theme-surface, white);
		color: var(--theme-text, hsl(0, 0%, 22%));
		font: inherit;
		font-size: 0.75rem;
		font-weight: 700;
	}

	.entity-review-preview-toggle:hover {
		background: var(--theme-surface-2, hsl(0, 0%, 96%));
	}

	.entity-review-preview-loading {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.entity-review-batch {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
		background: var(--theme-surface, hsl(0, 0%, 98%));
	}

	.entity-review-batch-actions button {
		border: 1px solid var(--theme-border, hsl(0, 0%, 78%));
		background: var(--theme-surface, white);
		color: var(--theme-text, hsl(0, 0%, 16%));
		font: inherit;
		font-size: 0.8rem;
		font-weight: 700;
	}

	.entity-review-batch-actions .entity-review-batch-approve {
		border-color: hsl(140, 45%, 38%);
		background: hsl(140, 45%, 38%);
		color: white;
	}

	.entity-review-batch-actions .entity-review-batch-approve:hover:not(:disabled) {
		background: hsl(140, 45%, 44%);
	}

	.entity-review-batch-actions .entity-review-batch-reject {
		border-color: var(--theme-accent-border, hsl(0, 70%, 78%));
		color: var(--theme-accent-text, hsl(0, 70%, 32%));
	}

	.entity-review-select-all {
		color: var(--theme-text-2, hsl(0, 0%, 30%));
	}

	.entity-review-selected-count {
		color: var(--theme-text-muted, hsl(0, 0%, 42%));
	}

	.entity-review-bulk-note {
		border: 1px solid var(--theme-border, hsl(0, 0%, 88%));
	}

	/* The global .entity-review-list sets overflow-y: auto, which a utility
	   could not override. */
	.entity-review-sublist {
		overflow: visible;
	}

	.entity-review-row summary:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 40%));
	}

	.entity-review-summary-meta {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.entity-review-badge {
		background: var(--theme-surface-2, hsl(0, 0%, 92%));
		color: var(--theme-text-2, hsl(0, 0%, 25%));
	}

	.entity-review-badge.stale {
		background: hsl(40, 90%, 88%);
		color: hsl(30, 60%, 25%);
	}

	/* Matches .entity-review-stale's shape so the two reviewer callouts read as
     one family. */
	.entity-review-submitter-note {
		border: 1px solid hsl(210, 45%, 82%);
		background: hsl(210, 60%, 97%);
		color: hsl(210, 40%, 22%);
	}

	.entity-review-stale {
		background: hsl(40 90% 92%);
		border: 1px solid hsl(40 70% 70%);
		color: hsl(30 60% 25%);
	}

	.entity-review-diff-old {
		color: var(--theme-text-muted, hsl(0 0% 45%));
	}

	.entity-review-diff-id {
		color: var(--theme-text-muted, hsl(0, 0%, 50%));
	}
</style>
