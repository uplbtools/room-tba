<script lang="ts">
	import { onDestroy } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { getSchedulerClasses } from '@lib/planner/scheduler-classes.js';
	import { plannerStore, termStore, toastStore } from '@lib/store.svelte';
	import {
		BLOCKED_GRID_DAYS,
		BLOCKED_GRID_END_MIN,
		BLOCKED_GRID_MODES,
		BLOCKED_GRID_SLOTS,
		BLOCKED_GRID_START_MIN,
		BLOCKED_GRID_STEP_MIN,
		blockedGridRows,
		blockedRangeLabel,
		blockedRangeSlotKeys,
		blockedSlotInfo,
		blockedSlotsForDay,
		blockedTimeLabel,
		hourSlotKeys,
		normalizeBlockedSlots,
		readBlockedSlotsForTerm,
		writeBlockedSlotsForTerm,
		type BlockedGridDay,
		type BlockedGridStep
	} from '@lib/planner/blocked-slots';
	import { CUSTOM_CURRICULUM_KEY } from '@lib/planner/curriculum';
	import { generateRandomizedSchedule } from '@lib/planner/gradesim-engine';
	import {
		AMIS_TIP_ROTATION_MS,
		DEFAULT_GENERATION_ESTIMATE_SECONDS,
		estimateGenerationSeconds,
		generationProgress,
		generationRemainingSeconds,
		nextAmisTip,
		recordGenerationDuration
	} from '@lib/planner/planner-loading';
	import type { PlannedSection } from '@lib/planner/types';
	import type { ClassMapValue } from '@lib/types';

	let {
		open = $bindable(false),
		programCode = '',
		yearKey = '',
		customCodes = [],
		scopeLabel = '',
		ongenerated
	}: {
		open?: boolean;
		programCode?: string;
		yearKey?: string;
		customCodes?: string[];
		scopeLabel?: string;
		ongenerated?: (payload: { label: string; sections: PlannedSection[] }) => void;
	} = $props();

	const activeTermId = $derived(plannerStore.activePlan?.termId ?? termStore.activeTermId ?? null);

	const START_OPTIONS = BLOCKED_GRID_SLOTS;
	const END_OPTIONS = [...BLOCKED_GRID_SLOTS.slice(1), BLOCKED_GRID_END_MIN];

	let generating = $state(false);
	let pendingAction = $state<'replace' | 'new' | null>(null);
	let statusMessage = $state('');
	let statusError = $state(false);
	let gridStepMinutes = $state<BlockedGridStep>(60);
	let activeTerm = $state<number | null>(null);
	type DayRange = { start: number | null; end: number | null };
	let rowRanges = $state<Record<string, DayRange>>({});
	const selected = new SvelteSet<string>();

	let generationRun = 0;
	let generationController: AbortController | null = null;
	let destroyed = false;
	let generationEstimateSeconds = $state(DEFAULT_GENERATION_ESTIMATE_SECONDS);
	let generationProgressValue = $state(0);
	let generationActualProgress = 0;
	let generationRemaining = $state(DEFAULT_GENERATION_ESTIMATE_SECONDS);
	let amisTip = $state('');
	let amisTipIndex = -1;
	let generationStartedAt = 0;
	let generationTicker: ReturnType<typeof setInterval> | null = null;
	let amisTipTicker: ReturnType<typeof setInterval> | null = null;

	function stopGenerationLoading() {
		if (generationTicker) {
			clearInterval(generationTicker);
			generationTicker = null;
		}
		if (amisTipTicker) {
			clearInterval(amisTipTicker);
			amisTipTicker = null;
		}
	}

	function startGenerationLoading() {
		stopGenerationLoading();
		generationEstimateSeconds = estimateGenerationSeconds();
		generationStartedAt = Date.now();
		generationProgressValue = 0;
		generationActualProgress = 0;
		generationRemaining = generationEstimateSeconds;
		const firstTip = nextAmisTip(-1);
		amisTipIndex = firstTip.index;
		amisTip = firstTip.tip;
		generationTicker = setInterval(() => {
			const elapsed = Date.now() - generationStartedAt;
			const timed = generationProgress(elapsed, generationEstimateSeconds);
			const actual = generationActualProgress * 100;
			generationProgressValue = Math.min(
				99,
				Math.max(generationProgressValue, timed, actual)
			);
			generationRemaining = generationRemainingSeconds(elapsed, generationEstimateSeconds);
		}, 50);
		amisTipTicker = setInterval(() => {
			const nextTip = nextAmisTip(amisTipIndex);
			amisTipIndex = nextTip.index;
			amisTip = nextTip.tip;
		}, AMIS_TIP_ROTATION_MS);
	}

	const gridRows = $derived(blockedGridRows(gridStepMinutes));
	const rowsPerHour = $derived(Math.max(1, Math.round(60 / gridStepMinutes)));
	const countLabel = $derived(
		selected.size
			? `${selected.size} blocked slot${selected.size === 1 ? '' : 's'}`
			: 'None blocked'
	);
	const canGenerate = $derived(
		yearKey === CUSTOM_CURRICULUM_KEY ? customCodes.length > 0 : Boolean(programCode && yearKey)
	);

	let dragValue: boolean | null = null;
	let ignoreClickKey: string | null = null;
	let pressTimer: ReturnType<typeof setTimeout> | null = null;
	let suppressClickKey = '';

	function clearPressTimer() {
		if (pressTimer) {
			clearTimeout(pressTimer);
			pressTimer = null;
		}
	}

	function pressStart(key: string, action: () => void) {
		clearPressTimer();
		suppressClickKey = '';
		pressTimer = setTimeout(() => {
			pressTimer = null;
			suppressClickKey = key;
			action();
		}, 450);
	}

	function pressEnd() {
		if (pressTimer) {
			clearTimeout(pressTimer);
			pressTimer = null;
		}
	}

	function pressClick(key: string, action: () => void) {
		const suppress = suppressClickKey === key;
		if (suppress) suppressClickKey = '';
		clearPressTimer();
		if (suppress) return;
		action();
	}

	function emptyRange(): DayRange {
		return { start: null, end: null };
	}

	function rangeForDay(dayKey: string): DayRange {
		const slots: NonNullable<ReturnType<typeof blockedSlotInfo>>[] = [];
		for (const key of selected) {
			const info = blockedSlotInfo(key);
			if (info?.day === dayKey) slots.push(info);
		}
		if (!slots.length) return emptyRange();
		slots.sort((a, b) => a.start - b.start);
		return {
			start: slots[0].start,
			end: Math.min(
				BLOCKED_GRID_END_MIN,
				Math.max(slots[0].start + BLOCKED_GRID_STEP_MIN, slots[slots.length - 1].end)
			)
		};
	}

	function syncRangesForDays(days: Iterable<string>) {
		const next = { ...rowRanges };
		for (const dayKey of days) next[dayKey] = rangeForDay(dayKey);
		rowRanges = next;
	}

	function loadTermPreferences(termId: number | null) {
		const initial = readBlockedSlotsForTerm(termId);
		selected.clear();
		for (const key of initial) selected.add(key);
		syncRangesForDays(BLOCKED_GRID_DAYS.map((day) => day.key));
	}

	function persistSelected() {
		writeBlockedSlotsForTerm(activeTerm, selected);
	}

	function applyKeys(keys: string[], value: boolean) {
		const touchedDays = new Set<string>();
		for (const key of keys) {
			if (value) selected.add(key);
			else selected.delete(key);
			const day = blockedSlotInfo(key)?.day;
			if (day) touchedDays.add(day);
		}
		syncRangesForDays(touchedDays);
		persistSelected();
	}

	function cellBlockedCount(keys: string[]) {
		let count = 0;
		for (const key of keys) {
			if (selected.has(key)) count++;
		}
		return count;
	}

	function cellBlocked(keys: string[]) {
		return keys.length > 0 && cellBlockedCount(keys) === keys.length;
	}

	function cellMixed(keys: string[]) {
		const count = cellBlockedCount(keys);
		return count > 0 && count < keys.length;
	}

	function cellTitle(day: BlockedGridDay, rangeLabel: string, keys: string[]) {
		const label = `${day.name} ${rangeLabel}`;
		if (cellBlocked(keys)) return `${label}: Blocked - avoid this time`;
		if (cellMixed(keys)) return `${label}: Partially blocked - click to block`;
		return `${label}: Open - click to block`;
	}

	function cellAriaLabel(day: BlockedGridDay, rangeLabel: string, keys: string[]) {
		const count = cellBlockedCount(keys);
		const label = `${day.name} ${rangeLabel}`;
		if (count === keys.length && keys.length > 0) return `${label} blocked`;
		if (count > 0) return `${label} partially blocked (${count}/${keys.length})`;
		return `${label} open`;
	}

	function onCellPointerDown(event: PointerEvent, keys: string[]) {
		if (event.button != null && event.button !== 0) return;
		const value = !cellBlocked(keys);
		dragValue = value;
		ignoreClickKey = keys[0] ?? null;
		applyKeys(keys, value);
		try {
			event.preventDefault();
		} catch {
			// Synthetic events may not be cancelable.
		}
	}

	function onCellPointerEnter(keys: string[]) {
		if (dragValue == null) return;
		if (keys.every((key) => selected.has(key) === dragValue)) return;
		applyKeys(keys, dragValue);
	}

	function onCellClick(keys: string[]) {
		const primary = keys[0] ?? null;
		if (ignoreClickKey && ignoreClickKey === primary) {
			ignoreClickKey = null;
			return;
		}
		applyKeys(keys, !cellBlocked(keys));
	}

	function endDrag() {
		if (dragValue == null) return;
		dragValue = null;
		const ignore = ignoreClickKey;
		setTimeout(() => {
			if (ignoreClickKey === ignore) ignoreClickKey = null;
		}, 0);
	}

	function dayBlockedCount(dayKey: string) {
		const keys = blockedSlotsForDay(dayKey);
		return keys.filter((key) => selected.has(key)).length;
	}

	function dayAllBlocked(dayKey: string) {
		const keys = blockedSlotsForDay(dayKey);
		return keys.length > 0 && keys.every((key) => selected.has(key));
	}

	function toggleDay(dayKey: string) {
		const keys = blockedSlotsForDay(dayKey);
		applyKeys(keys, !dayAllBlocked(dayKey));
	}

	function dayButtonTitle(day: BlockedGridDay) {
		const count = dayBlockedCount(day.key);
		const total = blockedSlotsForDay(day.key).length;
		return dayAllBlocked(day.key)
			? `Unblock all ${day.name} slots (${count} blocked)`
			: `Block all ${day.name} slots (${count} of ${total} blocked)`;
	}

	function hourAllBlocked(minute: number) {
		const keys = hourSlotKeys(minute);
		return keys.length > 0 && keys.every((key) => selected.has(key));
	}

	function hourTitle(minute: number) {
		const range = blockedRangeLabel(minute, Math.min(BLOCKED_GRID_END_MIN, minute + 60));
		const keys = hourSlotKeys(minute);
		const count = keys.filter((key) => selected.has(key)).length;
		return hourAllBlocked(minute)
			? `Unblock ${range} on Monday-Saturday (${count} blocked)`
			: `Block ${range} on Monday-Saturday (${count} of ${keys.length} blocked)`;
	}

	function toggleHour(minute: number) {
		const keys = hourSlotKeys(minute);
		applyKeys(keys, !hourAllBlocked(minute));
	}

	function updateStart(dayKey: string, value: string) {
		const range = rowRanges[dayKey] ?? emptyRange();
		if (!value) {
			rowRanges = { ...rowRanges, [dayKey]: { start: null, end: range.end } };
			return;
		}
		const start = Number(value);
		if (!Number.isFinite(start)) return;
		let end = range.end;
		if (end == null || end <= start) {
			end = Math.min(BLOCKED_GRID_END_MIN, start + 60);
			if (end <= start) end = BLOCKED_GRID_END_MIN;
		}
		rowRanges = { ...rowRanges, [dayKey]: { start, end } };
	}

	function updateEnd(dayKey: string, value: string) {
		const range = rowRanges[dayKey] ?? emptyRange();
		if (!value) {
			rowRanges = { ...rowRanges, [dayKey]: { start: range.start, end: null } };
			return;
		}
		const end = Number(value);
		if (!Number.isFinite(end)) return;
		let start = range.start;
		if (start == null || end <= start) start = Math.max(BLOCKED_GRID_START_MIN, end - 60);
		rowRanges = { ...rowRanges, [dayKey]: { start, end } };
	}

	function rowRangeReady(range: DayRange | undefined) {
		return Boolean(range && range.start != null && range.end != null && range.end > range.start);
	}

	function blockRowRange(dayKey: string) {
		const range = rowRanges[dayKey];
		if (!range || range.start == null || range.end == null || range.end <= range.start) return;
		applyKeys(blockedRangeSlotKeys(dayKey, range.start, range.end), true);
	}

	function clearAllBlocked() {
		selected.clear();
		syncRangesForDays(BLOCKED_GRID_DAYS.map((day) => day.key));
		persistSelected();
	}

	let wasOpen = false;
	$effect(() => {
		if (open && wasOpen && activeTerm !== activeTermId) {
			cancelGeneration();
			wasOpen = false;
			return;
		}
		if (open && !wasOpen) {
			gridStepMinutes = 60;
			statusMessage = '';
			statusError = false;
			pendingAction = null;
			stopGenerationLoading();
			generationProgressValue = 0;
			generationActualProgress = 0;
			generationRemaining = DEFAULT_GENERATION_ESTIMATE_SECONDS;
			amisTip = '';
			activeTerm = activeTermId;
			loadTermPreferences(activeTerm);
		}
		wasOpen = open;
	});

	function closeModal() {
		if (generating) return;
		clearPressTimer();
		pressEnd();
		dragValue = null;
		ignoreClickKey = null;
		open = false;
	}

	function cancelGeneration() {
		if (!generating) {
			closeModal();
			return;
		}
		generationRun += 1;
		generationController?.abort();
		generationController = null;
		stopGenerationLoading();
		generating = false;
		pendingAction = null;
		statusError = false;
		statusMessage = '';
		generationProgressValue = 0;
		generationActualProgress = 0;
		generationRemaining = DEFAULT_GENERATION_ESTIMATE_SECONDS;
		amisTip = '';
		clearPressTimer();
		pressEnd();
		dragValue = null;
		ignoreClickKey = null;
		open = false;
	}

	function changeGridMode(value: string) {
		const next = Number(value);
		gridStepMinutes = next === 30 || next === 15 ? next : 60;
		dragValue = null;
		ignoreClickKey = null;
	}

	function onWindowKeydown(event: KeyboardEvent) {
		if (!open || event.key !== 'Escape') return;
		event.preventDefault();
		if (generating) cancelGeneration();
		else closeModal();
	}

	async function generate(newPlan: boolean) {
		if (generating) return;
		const termId = activeTerm ?? activeTermId;
		if (termId == null) {
			statusError = true;
			statusMessage = 'Choose a term first.';
			return;
		}
		if (!canGenerate) {
			statusError = true;
			statusMessage =
				yearKey === CUSTOM_CURRICULUM_KEY
					? 'Add at least one subject to your own schedule first.'
					: 'Choose a program and year/semester first.';
			return;
		}
		const run = ++generationRun;
		const controller = new AbortController();
		generationController = controller;
		generating = true;
		pendingAction = newPlan ? 'new' : 'replace';
		statusError = false;
		statusMessage = 'Generating schedule…';
		startGenerationLoading();
		let generated = false;
		try {
			const rows = await getSchedulerClasses(termId);
			if (run !== generationRun || destroyed || controller.signal.aborted) return;
			const result = await generateRandomizedSchedule({
				termId,
				rows: rows as ClassMapValue[],
				programCode,
				yearKey,
				customCodes,
				blockedSlots: normalizeBlockedSlots(selected),
				signal: controller.signal,
				onProgress: (fraction) => {
					if (run !== generationRun || destroyed || controller.signal.aborted) return;
					generationActualProgress = Math.max(generationActualProgress, fraction);
					const elapsed = Date.now() - generationStartedAt;
					const timed = generationProgress(elapsed, generationEstimateSeconds);
					generationProgressValue = Math.min(
						99,
						Math.max(generationProgressValue, timed, generationActualProgress * 100)
					);
				}
			});
			if (run !== generationRun || destroyed || controller.signal.aborted) return;
			if (!result.ok) {
				statusError = true;
				statusMessage = result.message;
				return;
			}
			if (activeTermId !== termId) {
				cancelGeneration();
				return;
			}
			const applied = plannerStore.applyGeneratedSchedule(result.sections, {
				newPlan,
				label: result.entry.label
			});
			if (run !== generationRun || destroyed) return;
			if (!applied) {
				statusError = true;
				statusMessage = 'Could not save the generated schedule.';
				return;
			}
			const notes: string[] = [];
			if (result.missing.length) notes.push(`Could not schedule ${result.missing.join(', ')}`);
			if (result.overlaps > 0) {
				notes.push(`${result.overlaps} unavoidable overlap${result.overlaps === 1 ? '' : 's'}`);
			}
			if (result.blockedMissCount > 0) {
				const codes = result.blockedMissCodes.join(', ');
				notes.push(`Blocked-slot misses: ${result.blockedMissCount}${codes ? ` (${codes})` : ''}`);
			}
			toastStore.show(
				notes.length ? `Schedule created. ${notes.join('. ')}.` : 'Schedule created',
				notes.length ? 'info' : 'success'
			);
			ongenerated?.({ label: result.entry.label, sections: result.sections });
			generated = true;
		} catch (error) {
			if (run !== generationRun || destroyed || controller.signal.aborted) return;
			statusError = true;
			statusMessage = error instanceof Error ? error.message : 'Could not generate a schedule.';
		} finally {
			if (run === generationRun) {
				const elapsed = Date.now() - generationStartedAt;
				stopGenerationLoading();
				if (generated) {
					generationProgressValue = 100;
					recordGenerationDuration(elapsed);
				}
				if (generationController === controller) generationController = null;
				generating = false;
				pendingAction = null;
				if (generated && !destroyed) closeModal();
			}
		}
	}

	onDestroy(() => {
		destroyed = true;
		generationRun += 1;
		generationController?.abort();
		generationController = null;
		stopGenerationLoading();
		clearPressTimer();
	});
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} onkeydown={onWindowKeydown} />

{#if open}
	<div
		class="create-backdrop"
		role="presentation"
		onclick={(event) => {
			if (event.target === event.currentTarget) closeModal();
		}}
	>
		<div
			class="create-card"
			role="dialog"
			aria-modal="true"
			aria-labelledby="create-schedule-title"
		>
			<div class="create-head">
				<h2 id="create-schedule-title" class="create-title">Create a schedule</h2>
				{#if scopeLabel}
					<span class="create-scope-label">{scopeLabel}</span>
				{/if}
			</div>
			<p class="create-subtitle">
				Put the new schedule in a new plan tab, or replace everything already in this tab.
			</p>

			<div class="create-preferences">
				<section
					class="panel blocked-grid-panel"
					class:mode-60={gridStepMinutes === 60}
					class:mode-30={gridStepMinutes === 30}
					class:mode-15={gridStepMinutes === 15}
					aria-label="Blocked-slot grid"
				>
					<div class="panel-head">
						<span class="panel-title">Preferred free slots</span>
						<div class="grid-controls">
							<label class="grid-mode">
								Grid:
								<select
									aria-label="Blocked grid interval"
									value={String(gridStepMinutes)}
									onchange={(event) => changeGridMode(event.currentTarget.value)}
									disabled={generating}
								>
									{#each BLOCKED_GRID_MODES as mode (mode.value)}
										<option value={String(mode.value)}>{mode.label}</option>
									{/each}
								</select>
							</label>
							<span class="panel-count">{countLabel}</span>
						</div>
					</div>
					<p class="panel-help">
						Click or drag cells to block times. Click a day header or hourly time label to
						block/unblock all of that day or hour.
					</p>
					<p class="grid-hint" data-grid-hint="true">
						Tip: click the time/day labels to block or unblock all slots at once.
					</p>
					<div
						class="blocked-grid"
						role="grid"
						aria-label="Weekly blocked slots, Monday to Saturday, 7 AM to 7 PM"
					>
						<span class="grid-corner" aria-hidden="true">Time</span>
						{#each BLOCKED_GRID_DAYS as day (day.key)}
							<button
								type="button"
								class="grid-day"
								class:active={dayAllBlocked(day.key)}
								data-block-day={day.key}
								aria-pressed={dayAllBlocked(day.key)}
								aria-label={dayButtonTitle(day)}
								title={dayButtonTitle(day)}
								onclick={() => toggleDay(day.key)}
								disabled={generating}
							>
								{day.gridLabel}
							</button>
						{/each}
						{#each gridRows as row (row.minute)}
							{#if row.minute % 60 === 0}
								<button
									type="button"
									class="grid-time"
									class:active={hourAllBlocked(row.minute)}
									style={`grid-row: span ${rowsPerHour}`}
									data-block-time={row.minute}
									aria-pressed={hourAllBlocked(row.minute)}
									aria-label={hourTitle(row.minute)}
									title={hourTitle(row.minute)}
									onclick={() => toggleHour(row.minute)}
									disabled={generating}
								>
									{blockedTimeLabel(row.minute)}
								</button>
							{/if}
							{#each BLOCKED_GRID_DAYS as day (day.key)}
								{@const keys = row.keysByDay[day.key] ?? []}
								<button
									type="button"
									class="grid-cell"
									class:blocked={cellBlocked(keys)}
									class:mixed={cellMixed(keys)}
									data-block-slot={keys[0] ?? `${day.key}-${row.minute}`}
									data-day={day.key}
									data-minute={row.minute}
									data-span-minutes={gridStepMinutes}
									aria-pressed={cellBlocked(keys)}
									aria-label={cellAriaLabel(day, row.rangeLabel, keys)}
									title={cellTitle(day, row.rangeLabel, keys)}
									onpointerdown={(event) => onCellPointerDown(event, keys)}
									onpointerenter={() => onCellPointerEnter(keys)}
									onclick={() => onCellClick(keys)}
									disabled={generating}
								>
									{cellBlocked(keys) ? 'Blocked' : cellMixed(keys) ? 'Mixed' : ''}
								</button>
							{/each}
						{/each}
					</div>
				</section>

				<section class="panel blocked-rows-panel" aria-label="Time-slot blocking">
					<div class="panel-head">
						<span class="panel-title">Block by day &amp; time</span>
						<span class="panel-count">{countLabel}</span>
					</div>
					<p class="panel-help">
						Pick a start and end time in 15-minute steps and press Block. Click or hold a day to
						block the whole day instantly; hold Block to apply the selected range.
					</p>
					<div class="blocked-days">
						{#each BLOCKED_GRID_DAYS as day (day.key)}
							{@const range = rowRanges[day.key] ?? emptyRange()}
							<div class="blocked-row" data-block-row={day.key}>
								<button
									type="button"
									class="blocked-day"
									class:active={dayAllBlocked(day.key)}
									data-block-day={day.key}
									aria-pressed={dayAllBlocked(day.key)}
									aria-label={dayButtonTitle(day)}
									title={dayButtonTitle(day)}
									onpointerdown={() => pressStart(`day-${day.key}`, () => toggleDay(day.key))}
									onpointerup={pressEnd}
									onpointerleave={pressEnd}
									onpointercancel={pressEnd}
									onclick={() => pressClick(`day-${day.key}`, () => toggleDay(day.key))}
									oncontextmenu={(event) => event.preventDefault()}
									disabled={generating}
								>
									{day.label}
								</button>
								<div class="blocked-range">
									<select
										aria-label={`${day.name} start time`}
										data-block-start={day.key}
										value={range.start == null ? '' : String(range.start)}
										onchange={(event) => updateStart(day.key, event.currentTarget.value)}
										disabled={generating}
									>
										<option value="">--:--</option>
										{#each START_OPTIONS as minute (minute)}
											<option value={String(minute)}>{blockedTimeLabel(minute)}</option>
										{/each}
									</select>
									<span>to</span>
									<select
										aria-label={`${day.name} end time`}
										data-block-end={day.key}
										value={range.end == null ? '' : String(range.end)}
										onchange={(event) => updateEnd(day.key, event.currentTarget.value)}
										disabled={generating}
									>
										<option value="">--:--</option>
										{#each END_OPTIONS as minute (minute)}
											<option value={String(minute)}>{blockedTimeLabel(minute)}</option>
										{/each}
									</select>
								</div>
								<button
									type="button"
									class="blocked-apply"
									data-block-apply={day.key}
									onpointerdown={() => pressStart(`block-${day.key}`, () => blockRowRange(day.key))}
									onpointerup={pressEnd}
									onpointerleave={pressEnd}
									onpointercancel={pressEnd}
									onclick={() => pressClick(`block-${day.key}`, () => blockRowRange(day.key))}
									oncontextmenu={(event) => event.preventDefault()}
									disabled={generating || !rowRangeReady(range)}
								>
									Block
								</button>
							</div>
						{/each}
					</div>
					<div class="panel-footer">
						<button
							type="button"
							class="blocked-clear"
							disabled={selected.size === 0 || generating}
							onclick={clearAllBlocked}
						>
							Clear Blocked Slots
						</button>
					</div>
				</section>
			</div>

			{#if generating}
				<div
					class="create-status create-status--loading"
					role="status"
					aria-live="polite"
					aria-busy="true"
				>
					<div class="create-status__head">
						<span class="create-status__label">{statusMessage || 'Generating schedule…'}</span>
						<span class="create-status__time">
							{generationRemaining > 0
								? `~${generationRemaining}s left`
								: 'Almost done…'}
						</span>
					</div>
					<span
						class="create-status__track"
						role="progressbar"
						aria-label="Schedule generation progress"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={Math.round(generationProgressValue)}
					>
						<span
							class="create-status__bar"
							style={`width: ${Math.max(0, Math.min(100, generationProgressValue))}%`}
						></span>
					</span>
					{#if amisTip}
						<p class="create-status__tip" data-gradesim-planner-loader-tip="true">
							AMIS tip: {amisTip}
						</p>
					{/if}
				</div>
			{:else if statusMessage}
				<p class="create-status" class:create-status--error={statusError} role="status">
					{statusMessage}
				</p>
			{/if}

			<div class="create-actions">
				<button
					type="button"
					class="create-btn create-btn--cancel"
					onclick={cancelGeneration}
				>
					Cancel
				</button>
				<button
					type="button"
					class="create-btn create-btn--replace"
					disabled={generating || !canGenerate}
					onclick={() => generate(false)}
				>
					{generating && pendingAction === 'replace' ? 'Generating…' : 'Replace this tab'}
				</button>
				<button
					type="button"
					class="create-btn create-btn--new"
					disabled={generating || !canGenerate}
					onclick={() => generate(true)}
				>
					{generating && pendingAction === 'new' ? 'Generating…' : 'New plan tab'}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.create-backdrop {
		position: fixed;
		inset: 0;
		z-index: 2147483000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 12px;
		background: rgba(0, 0, 0, 0.55);
		box-sizing: border-box;
	}

	.create-card {
		width: min(960px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
		overflow-y: auto;
		box-sizing: border-box;
		padding: 16px;
		border: 1px solid #d6d3d1;
		border-radius: 12px;
		background: #fff;
		color: #292524;
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
		font:
			12px/1.35 system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
	}

	.create-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}

	.create-title {
		margin: 0;
		font-size: 17px;
		font-weight: 800;
		color: #7b1113;
	}

	.create-scope-label {
		font-size: 11px;
		font-weight: 700;
		color: #57534e;
		text-align: right;
	}

	.create-subtitle {
		margin: 4px 0 10px;
		font-size: 12px;
		line-height: 1.4;
		color: #57534e;
	}

	.create-preferences {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(280px, 330px);
		align-items: start;
		gap: 10px;
		width: 100%;
		min-width: 0;
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 6px;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 9px;
		border: 1px solid #e7e5e4;
		border-radius: 9px;
		background: #fafaf9;
	}

	.panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}

	.panel-title {
		font-size: 12px;
		font-weight: 800;
		color: #7b1113;
	}

	.grid-controls {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
		flex-wrap: wrap;
	}

	.grid-mode {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 10px;
		font-weight: 700;
		color: #57534e;
		white-space: nowrap;
	}

	.grid-mode select {
		min-height: 22px;
		padding: 3px 5px;
		border: 1px solid #d6d3d1;
		border-radius: 5px;
		background: #fff;
		color: #292524;
		font:
			650 10px/1.1 system-ui,
			sans-serif;
	}

	.panel-count {
		font-size: 10px;
		font-weight: 700;
		color: #57534e;
		white-space: nowrap;
	}

	.panel-help {
		margin: 0;
		font-size: 10px;
		font-weight: 500;
		line-height: 1.35;
		color: #78716c;
	}

	.grid-hint {
		margin: -2px 0 0;
		font-size: 9.5px;
		font-weight: 600;
		line-height: 1.3;
		color: #a8a29e;
	}

	.blocked-grid-panel {
		--grid-cell-h: 12px;
		--grid-cell-font: 6px;
	}

	.blocked-grid-panel.mode-60 {
		--grid-cell-h: 20px;
		--grid-cell-font: 8px;
	}

	.blocked-grid-panel.mode-30 {
		--grid-cell-h: 14px;
		--grid-cell-font: 7px;
	}

	.blocked-grid-panel.mode-15 {
		--grid-cell-h: 10px;
		--grid-cell-font: 6px;
	}

	.blocked-grid {
		display: grid;
		grid-template-columns: 56px repeat(6, minmax(0, 1fr));
		gap: 1px;
		width: 100%;
		user-select: none;
		-webkit-user-select: none;
	}

	.grid-corner {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 20px;
		font-size: 8px;
		font-weight: 700;
		color: #78716c;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	button.grid-day {
		min-height: 20px;
		padding: 1px 3px;
		border: 1px solid #d6d3d1;
		border-radius: 4px;
		background: #fff;
		color: #44403c;
		font:
			750 9px/1.1 system-ui,
			sans-serif;
		cursor: pointer;
		touch-action: none;
	}

	button.grid-time {
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding: 2px 2px;
		border: 1px solid #d6d3d1;
		border-radius: 4px;
		background: #fff;
		color: #44403c;
		font:
			750 8px/1.1 system-ui,
			sans-serif;
		cursor: pointer;
		touch-action: none;
		overflow: hidden;
		white-space: nowrap;
	}

	button.grid-day.active,
	button.grid-time.active {
		background: #e7e5e4;
		color: #292524;
		border-color: #a8a29e;
	}

	button.grid-cell {
		display: flex;
		align-items: center;
		justify-content: center;
		height: var(--grid-cell-h);
		min-height: var(--grid-cell-h);
		padding: 0 2px;
		border: 1px solid #e7e5e4;
		border-radius: 2px;
		background: #fff;
		color: #57534e;
		font:
			700 var(--grid-cell-font) / 1 system-ui,
			sans-serif;
		cursor: pointer;
		touch-action: none;
		overflow: hidden;
		white-space: nowrap;
	}

	button.grid-cell.blocked {
		background: repeating-linear-gradient(135deg, #e7e5e4 0, #e7e5e4 4px, #d6d3d1 4px, #d6d3d1 8px);
		color: #57534e;
		border-color: #a8a29e;
		text-decoration: line-through;
	}

	button.grid-cell.mixed {
		background: repeating-linear-gradient(135deg, #f5f5f4 0, #f5f5f4 4px, #e7e5e4 4px, #e7e5e4 8px);
		border-color: #d6d3d1;
	}

	.panel button:hover:not(:disabled) {
		filter: brightness(0.97);
	}

	.panel button:focus-visible,
	.panel select:focus-visible {
		outline: 2px solid #bd8618;
		outline-offset: 1px;
	}

	.panel button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.blocked-days {
		display: flex;
		flex-direction: column;
		gap: 5px;
		width: 100%;
	}

	.blocked-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 4px 6px;
		padding: 4px 5px;
		border: 1px solid #e7e5e4;
		border-radius: 7px;
		background: #fff;
		touch-action: manipulation;
	}

	.blocked-day {
		grid-column: 1;
		grid-row: 1;
		min-height: 26px;
		padding: 3px 7px;
		border: 1px solid #d6d3d1;
		border-radius: 6px;
		background: #fff;
		color: #292524;
		font:
			750 10px/1.2 system-ui,
			sans-serif;
		cursor: pointer;
		text-align: left;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: manipulation;
	}

	.blocked-day.active {
		background: repeating-linear-gradient(135deg, #e7e5e4 0, #e7e5e4 4px, #d6d3d1 4px, #d6d3d1 8px);
		color: #44403c;
		border-color: #a8a29e;
	}

	.blocked-range {
		grid-column: 1 / -1;
		grid-row: 2;
		display: flex;
		align-items: center;
		gap: 4px;
		justify-content: flex-start;
	}

	.blocked-range span {
		font-size: 10px;
		font-weight: 600;
		color: #78716c;
	}

	.blocked-range select {
		min-height: 26px;
		max-width: 88px;
		min-width: 0;
		flex: 0 1 88px;
		padding: 2px 4px;
		border: 1px solid #d6d3d1;
		border-radius: 6px;
		background: #fff;
		color: #292524;
		font:
			650 10px/1.2 system-ui,
			sans-serif;
	}

	.blocked-apply {
		grid-column: 2;
		grid-row: 1;
		min-height: 26px;
		padding: 3px 9px;
		border: 1px solid #7b1113;
		border-radius: 6px;
		background: #7b1113;
		color: #fff;
		font:
			800 10px/1.2 system-ui,
			sans-serif;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: manipulation;
		white-space: nowrap;
	}

	.blocked-apply:hover:not(:disabled) {
		filter: brightness(1.08);
	}

	.panel-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
	}

	.blocked-clear {
		padding: 5px 9px;
		border: 1px solid #c9a9a9;
		border-radius: 6px;
		background: #fff;
		color: #7b1113;
		font:
			700 10px/1.2 system-ui,
			sans-serif;
		cursor: pointer;
		white-space: nowrap;
	}

	.blocked-clear:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.create-status {
		margin: 10px 0 0;
		padding: 7px 9px;
		border: 1px solid #d6d3d1;
		border-radius: 7px;
		background: #fafaf9;
		color: #44403c;
		font-size: 11px;
		font-weight: 600;
		line-height: 1.4;
	}

	.create-status--error {
		border-color: #fecaca;
		background: #fef2f2;
		color: #991b1b;
	}

	.create-status--loading {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding: 8px 10px 7px;
		border-color: #e7cfc9;
		background: linear-gradient(180deg, #fff8f6, #fffdfc);
		color: #7b1113;
		overflow: hidden;
	}

	.create-status__head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}

	.create-status__label {
		font-size: 11px;
		font-weight: 700;
		line-height: 1.2;
	}

	.create-status__time {
		flex: 0 0 auto;
		font-size: 10.5px;
		font-weight: 600;
		line-height: 1.2;
		color: #8f5b53;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.create-status__track {
		position: relative;
		display: block;
		width: 100%;
		height: 8px;
		border-radius: 999px;
		background: #f1e1df;
		overflow: hidden;
	}

	.create-status__bar {
		display: block;
		height: 100%;
		min-width: 0;
		border-radius: inherit;
		background: linear-gradient(90deg, #7b1113, #b45309 55%, #7b1113);
		box-shadow: 0 0 6px rgba(123, 17, 19, 0.35);
		transition: width 45ms linear;
		will-change: width;
	}

	.create-status__tip {
		margin: 0;
		padding-top: 5px;
		border-top: 1px solid #f0dfdc;
		font-size: 10.5px;
		font-weight: 500;
		line-height: 1.4;
		color: #7a5a55;
	}

	@media (prefers-reduced-motion: reduce) {
		.create-status__bar {
			transition: none;
		}
	}

	.create-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 12px;
	}

	.create-btn {
		min-height: 34px;
		padding: 7px 14px;
		border-radius: 7px;
		font:
			700 12px/1.2 system-ui,
			sans-serif;
		cursor: pointer;
	}

	.create-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.create-btn--cancel {
		border: 1px solid #d6d3d1;
		background: #fff;
		color: #292524;
	}

	.create-btn--replace {
		border: 1px solid #dc2626;
		background: #fff;
		color: #991b1b;
	}

	.create-btn--new {
		border: 1px solid #5c0c0e;
		background: #7b1113;
		color: #fff;
	}

	.create-btn:focus-visible {
		outline: 2px solid #bd8618;
		outline-offset: 2px;
	}

	@media (max-width: 860px) {
		.create-preferences {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (max-width: 420px) {
		.blocked-grid {
			grid-template-columns: 48px repeat(6, minmax(0, 1fr));
		}
	}
</style>
