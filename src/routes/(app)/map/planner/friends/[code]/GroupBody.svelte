<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { isHttpError } from '@sveltejs/kit';
	import { onMount, tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import {
		getGroup,
		getGroupVersion,
		getMe,
		removeMember
	} from '#lib/functions/planner-groups.remote.js';
	import { getFriendsStore, getTermStore, getToast } from '#lib/utils/context.js';
	import { formatMinutesRange } from '#lib/utils/planner/format.js';
	import {
		bestWindows,
		dayCount,
		freeCounts,
		sameClass,
		type BestWindow
	} from '#lib/utils/planner/friends.js';
	import type { GroupMemberView, GroupView } from '#lib/utils/planner/group-view.js';
	import { timeAgo } from '#lib/utils/planner/time-ago.js';
	import FriendForm from '../FriendForm.svelte';
	import GroupGrid from './GroupGrid.svelte';
	import GroupHeader from './GroupHeader.svelte';
	import GroupMembers from './GroupMembers.svelte';
	import GroupMenu from './GroupMenu.svelte';
	import SlotDetail from './SlotDetail.svelte';
	import ShareSettings from './ShareSettings.svelte';
	import MemberList from './MemberList.svelte';

	const { view }: { view: GroupView } = $props();

	const toast = getToast();
	const termStore = getTermStore();
	const friends = getFriendsStore();
	const joined = $derived(friends.get(view.code));
	let looking = $state(false);
	const hidden = new SvelteSet<number>();
	const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	type Slot = { dayIndex: number; startMin: number; endMin: number };
	let selected = $state<Slot | null>(null);
	let isOwner = $state(false);
	let list = $state<MemberList>();
	let shownAt = $state(Date.now());
	let offline = $state(false);
	let version: string | null = null;

	const checked = $derived(view.members.filter((m) => !hidden.has(m.id)));
	const days = $derived(dayCount(view.members.map((m) => m.blocks)));
	const counts = $derived(
		freeCounts(
			checked.map((m) => m.blocks),
			days
		)
	);
	const best = $derived(bestWindows(counts, checked.length));
	const everyone = $derived(best.length > 0 && best[0].free === checked.length);
	const same = $derived(
		sameClass(checked.filter((m) => m.showClasses).map((m) => ({ name: m.name, blocks: m.blocks })))
	);
	const term = $derived(termStore.terms.find((t) => t.id === view.termId));
	const termName = $derived(
		term?.semester === '1'
			? '1st sem'
			: term?.semester === '2'
				? '2nd sem'
				: term?.semester === 'midyear'
					? 'Midyear'
					: (term?.label ?? '')
	);
	const people = $derived(
		`${view.members.length} ${view.members.length === 1 ? 'person' : 'people'}`
	);
	const latest = $derived(
		view.members.map((m) => m.updatedAt ?? '').reduce((a, b) => (a > b ? a : b), '')
	);
	const sub = $derived(
		offline
			? `Offline, showing ${new Date(shownAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
			: [termName, people, latest && `updated ${timeAgo(latest)}`].filter(Boolean).join(', ')
	);
	const heading = $derived(
		checked.length === 1 ? 'Your free time' : everyone ? "Everyone's free" : 'Most people free'
	);

	const range = (w: BestWindow) => formatMinutesRange(w.startMin, w.endMin).replace('–', ' to ');

	function toggle(id: number, on: boolean) {
		if (on) hidden.delete(id);
		else hidden.add(id);
		selected = null;
	}

	function pick(dayIndex: number, startMin: number) {
		selected = { dayIndex, startMin, endMin: startMin + 30 };
	}

	async function loadMe() {
		if (!joined) return;
		try {
			isOwner = (await getMe({ code: joined.code, token: joined.token })).isOwner;
		} catch (e) {
			if (isHttpError(e) && [403, 404].includes(e.status)) friends.remove(view.code);
		}
	}

	async function remove(member: GroupMemberView) {
		if (!joined || !confirm(`Remove ${member.name} from this group?`)) return;
		try {
			await removeMember({ code: joined.code, token: joined.token, memberId: member.id });
		} catch {
			toast.show("Couldn't remove them.", 'error');
		}
	}

	async function invite() {
		const url = `${location.origin}/map/planner/friends/${view.code}`;
		const text = 'Add your sched to our group on Room TBA';
		try {
			if (navigator.share && matchMedia('(pointer: coarse)').matches) {
				await navigator.share({ text, url });
			} else {
				await navigator.clipboard.writeText(`${text}\n${url}`);
				toast.show('Link copied. Paste it in your group chat.', 'success');
			}
		} catch (error) {
			if ((error as Error).name !== 'AbortError') toast.show("Couldn't copy the link.", 'error');
		}
	}

	async function check() {
		await tick();
		void friends.publishAll();
		void loadMe();
		if (document.visibilityState !== 'visible') return;
		try {
			const stamp = getGroupVersion(view.code);
			await stamp.refresh();
			if (version !== null && stamp.current !== version) await getGroup(view.code).refresh();
			version = stamp.current ?? version;
			offline = false;
			shownAt = Date.now();
		} catch {
			offline = true;
		}
	}

	onMount(() => {
		void check();
		const poll = setInterval(check, 60_000);
		return () => clearInterval(poll);
	});
</script>

<svelte:document onvisibilitychange={check} />
<svelte:window ononline={check} onoffline={() => (offline = true)} />

<GroupHeader title={view.name} {sub}>
	{#snippet menu()}
		{#if joined}
			<GroupMenu membership={joined} {isOwner} name={view.name} onInvite={invite} />
		{/if}
	{/snippet}
</GroupHeader>

<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
	{#if !joined && !looking}
		<section class="border-b border-border bg-elevated p-3" aria-labelledby="group-join">
			<h2 id="group-join" class="mb-3 text-[0.9375rem] font-semibold text-ink">
				Add your schedule
			</h2>
			<FriendForm termId={view.termId} code={view.code} groupName={view.name} onDone={loadMe} />
			<button
				type="button"
				class="mt-2 min-h-11 w-full cursor-pointer text-[0.9375rem] text-muted underline"
				onclick={() => (looking = true)}>Just looking</button
			>
		</section>
	{/if}
	<GroupMembers
		members={view.members}
		{hidden}
		onToggle={toggle}
		onInvite={invite}
		onMore={() => list?.open()}
		soloInvite={view.members.length === 1}
	/>

	<section class="border-t border-border px-3 py-3" aria-labelledby="group-best">
		<h2 id="group-best" class="mb-1 text-[0.9375rem] font-semibold text-ink">{heading}</h2>
		{#if checked.length === 0}
			<p class="py-2 text-sm text-muted">Check at least one person.</p>
		{:else if best.length === 0}
			<p class="py-2 text-sm text-muted">No time works for the people checked this week.</p>
		{:else}
			<ul class="m-0 list-none p-0">
				{#each best as window (`${window.dayIndex}-${window.startMin}`)}
					<li>
						<button
							type="button"
							class="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-1 text-left text-[0.9375rem] text-ink hover:bg-border/60"
							onclick={() => (selected = window)}
						>
							<span class="w-10 font-semibold">{DAYS[window.dayIndex]}</span>
							<span class="flex-1">{range(window)}</span>
							<span class="text-muted tabular-nums">{window.free}/{checked.length}</span>
							<ChevronRight size={16} class="text-muted" aria-hidden="true" />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<div class="border-t border-border pt-3">
		<GroupGrid {counts} total={checked.length} highlight={selected} onPick={pick} />
	</div>

	{#if same.length > 0}
		<section class="border-t border-border px-3 pt-3" aria-labelledby="group-same">
			<h2 id="group-same" class="mb-1 text-[0.9375rem] font-semibold text-ink">Same class</h2>
			<ul class="m-0 list-none p-0">
				{#each same as entry (entry.label)}
					<li class="flex min-h-11 items-center justify-between gap-3 text-[0.9375rem] text-ink">
						<span class="font-semibold">{entry.label}</span>
						<span class="text-right text-muted">{entry.names.join(', ')}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if selected}
		<div class="sticky bottom-0 z-10 bg-elevated pb-2 shadow-[0_-4px_12px_hsl(0_0%_0%/0.08)]">
			<SlotDetail slot={selected} members={checked} onClose={() => (selected = null)} />
		</div>
	{/if}
	{#if joined}
		<ShareSettings membership={joined} />
	{/if}
</div>

<MemberList
	bind:this={list}
	members={view.members}
	{hidden}
	onToggle={toggle}
	onRemove={isOwner ? remove : undefined}
/>
