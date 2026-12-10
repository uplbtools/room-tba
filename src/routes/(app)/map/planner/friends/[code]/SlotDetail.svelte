<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { formatMinutesRange } from '#lib/utils/planner/format.js';
	import type { GroupMemberView } from '#lib/utils/planner/group-view.js';

	type Slot = { dayIndex: number; startMin: number; endMin: number };
	type Props = { slot: Slot; members: GroupMemberView[]; onClose: () => void };
	const { slot, members, onClose }: Props = $props();

	const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const busyBlock = (m: GroupMemberView) =>
		m.blocks.find(
			(b) => b.dayIndex === slot.dayIndex && b.startMin < slot.endMin && b.endMin > slot.startMin
		);
	const busy = $derived(members.filter((m) => busyBlock(m)));
	const free = $derived(members.filter((m) => !busyBlock(m)));
	const when = $derived(
		`${DAYS[slot.dayIndex]} ${formatMinutesRange(slot.startMin, slot.endMin).replace('–', ' to ')}`
	);
	const detail = (m: GroupMemberView) => {
		const b = busyBlock(m);
		if (!b?.courseCode) return '';
		return ` (${b.courseCode} ${b.section}${b.roomCode ? `, ${b.roomCode}` : ''})`;
	};
</script>

<section class="border-t border-border px-3 pt-3" aria-label="Who is free {when}">
	<div class="flex items-center justify-between">
		<h2 class="text-[0.9375rem] font-semibold text-ink">
			{when}, {free.length} of {members.length} free
		</h2>
		<button
			type="button"
			class="grid size-11 cursor-pointer place-items-center rounded-full text-ink hover:bg-border"
			onclick={onClose}
			aria-label="Close"
		>
			<X size={18} aria-hidden="true" />
		</button>
	</div>
	<p class="mb-1 text-[0.9375rem] text-ink">
		<span class="font-semibold">Free</span>
		{free.length ? free.map((m) => m.name).join(', ') : 'Nobody'}
	</p>
	<p class="text-[0.9375rem] text-ink">
		<span class="font-semibold">Busy</span>
		{busy.length ? busy.map((m) => m.name + detail(m)).join(', ') : 'Nobody'}
	</p>
</section>
