<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import type { GroupMemberView } from '#lib/utils/planner/group-view.js';

	type Props = {
		members: GroupMemberView[];
		hidden: Set<number>;
		onToggle: (id: number, on: boolean) => void;
		onInvite: () => void;
		onMore: () => void;
		soloInvite: boolean;
	};
	const { members, hidden, onToggle, onInvite, onMore, soloInvite }: Props = $props();

	const DAY_MS = 24 * 60 * 60 * 1000;
	const recent = (m: GroupMemberView) =>
		!!m.changedAt && Date.now() - new Date(m.changedAt).getTime() < DAY_MS;
	const SHOWN = 5;
	const collapsed = $derived(members.length > 7);
	const strip = $derived(collapsed ? members.slice(0, SHOWN) : members);
	const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?';
	const short = (name: string) => (name.length > 12 ? `${name.slice(0, 11)}…` : name);
</script>

<ul
	class="m-0 flex min-h-13 [scrollbar-width:none] list-none items-center gap-2 overflow-x-auto px-3 py-0"
	aria-label="People in this group"
>
	{#each strip as member (member.id)}
		{@const on = !hidden.has(member.id)}
		<li>
			<label class="chip" data-on={on}>
				<input
					type="checkbox"
					class="sr-only"
					checked={on}
					onchange={(e) => onToggle(member.id, e.currentTarget.checked)}
					aria-label={member.name}
				/>
				<span
					class="chip__pill flex h-9 items-center gap-1.5 rounded-full py-0 pr-2.5 pl-1 text-[0.875rem] whitespace-nowrap"
				>
					<span
						class="chip__initial grid h-7 w-7 place-items-center rounded-full text-[0.8125rem] font-semibold"
						aria-hidden="true">{initial(member.name)}</span
					>
					<span class="chip__name">{short(member.name)}</span>
					{#if on}<Check size={14} aria-hidden="true" />{/if}
					{#if recent(member)}
						<span
							class="chip__dot h-2 w-2 rounded-full"
							role="img"
							aria-label="Changed their schedule recently"
						></span>
					{/if}
				</span>
			</label>
		</li>
	{/each}
	{#if collapsed}
		<li>
			<button type="button" class="chip" onclick={onMore}>
				<span
					class="chip__pill flex h-9 items-center gap-1.5 rounded-full px-2.5 py-0 text-[0.875rem] whitespace-nowrap"
				>
					<span class="chip__name">+{members.length - SHOWN}</span>
				</span>
				<span class="sr-only">Show all {members.length} people</span>
			</button>
		</li>
	{/if}
	<li>
		<button type="button" class={['chip', soloInvite && 'chip--primary']} onclick={onInvite}>
			<span
				class={[
					'chip__pill flex h-9 items-center gap-1.5 rounded-full px-2.5 py-0 text-[0.875rem] whitespace-nowrap',
					soloInvite && 'font-semibold'
				]}
			>
				<Plus size={16} aria-hidden="true" />
				<span class="chip__name">Invite</span>
			</span>
		</button>
	</li>
</ul>

<style>
	.chip {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		cursor: pointer;
	}

	.chip__pill {
		border: 1px solid var(--color-border-input);
		background: var(--color-elevated);
		color: var(--color-ink);
	}

	.chip[data-on='false'] .chip__pill {
		background: transparent;
		color: var(--color-muted);
	}

	.chip__dot {
		background: var(--theme-accent-fill, #7b1113);
	}

	.chip__initial {
		background: var(--color-border);
	}

	.chip:has(:focus-visible),
	.chip:focus-visible {
		outline: 2px solid var(--color-ink);
		outline-offset: 2px;
		border-radius: 999px;
	}

	.chip--primary .chip__pill {
		border-color: var(--theme-accent-fill, #7b1113);
		background: var(--theme-accent-fill, #7b1113);
		color: #fff;
	}
</style>
