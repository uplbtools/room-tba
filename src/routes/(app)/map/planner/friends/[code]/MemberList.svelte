<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { timeAgo } from '#lib/utils/planner/time-ago.js';
	import type { GroupMemberView } from '#lib/utils/planner/group-view.js';

	type Props = {
		members: GroupMemberView[];
		hidden: Set<number>;
		onToggle: (id: number, on: boolean) => void;
		onRemove?: (member: GroupMemberView) => void;
	};
	const { members, hidden, onToggle, onRemove }: Props = $props();

	let dialog = $state<HTMLDialogElement | null>(null);
	export const open = () => dialog?.showModal();

	const changedLine = (m: GroupMemberView) =>
		m.changedAt
			? m.showClasses && m.changed
				? `${m.name} changed ${m.changed}, ${timeAgo(m.changedAt)}`
				: `${m.name}'s schedule changed, ${timeAgo(m.changedAt)}`
			: null;
</script>

<dialog
	bind:this={dialog}
	class="sheet fixed top-auto right-0 bottom-0 left-0 mx-auto my-0 max-h-[70dvh] w-full max-w-[26rem] rounded-t-2xl rounded-b-none border-0 p-0"
	aria-labelledby="group-people-title"
>
	<header class="flex items-center justify-between pt-2 pr-2 pb-1 pl-4">
		<h2 id="group-people-title" class="m-0 text-[1.0625rem] font-semibold">
			{members.length} people
		</h2>
		<button
			type="button"
			class="sheet__close grid size-11 cursor-pointer place-items-center rounded-full border-0"
			onclick={() => dialog?.close()}
			aria-label="Close"
		>
			<X size={20} aria-hidden="true" />
		</button>
	</header>
	<ul class="m-0 list-none overflow-y-auto px-2 pt-0 pb-4">
		{#each members as member (member.id)}
			{@const line = changedLine(member)}
			<li>
				<label class="sheet__row flex min-h-11 cursor-pointer items-center gap-3 px-2 py-1">
					<input
						class="size-5"
						type="checkbox"
						checked={!hidden.has(member.id)}
						onchange={(e) => onToggle(member.id, e.currentTarget.checked)}
					/>
					<span class="flex min-w-0 flex-col">
						<span class="text-[1rem] wrap-anywhere">{member.name}</span>
						{#if line}<span class="sheet__sub text-[0.8125rem]">{line}</span>{/if}
					</span>
				</label>
				{#if onRemove}
					<button
						type="button"
						class="sheet__remove ml-10 min-h-11 cursor-pointer border-0 px-2 py-0 text-[0.875rem] underline"
						onclick={() => onRemove(member)}
					>
						Remove {member.name}
					</button>
				{/if}
			</li>
		{/each}
	</ul>
</dialog>

<style>
	.sheet {
		background: var(--color-elevated);
		color: var(--color-ink);
		box-shadow: var(--shadow-lg);
	}

	.sheet::backdrop {
		background: hsl(0 0% 0% / 0.35);
	}

	.sheet__close {
		background: transparent;
		color: inherit;
	}

	.sheet__row input {
		accent-color: var(--color-ink);
	}

	.sheet__remove {
		background: transparent;
		color: var(--color-bad);
	}

	.sheet__sub {
		color: var(--color-muted);
	}
</style>
