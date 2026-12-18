<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leaveGroup, renameGroup, resetLink } from '#lib/functions/planner-groups.remote.js';
	import type { Membership } from '#lib/stores/new/data/FriendsStore.svelte.js';
	import { getFriendsStore, getToast } from '#lib/utils/context.js';

	type Props = { membership: Membership; isOwner: boolean; name: string; onInvite: () => void };
	const { membership, isOwner, name, onInvite }: Props = $props();

	const friends = getFriendsStore();
	const toast = getToast();
	let menu = $state<HTMLElement | null>(null);
	let dialog = $state<HTMLDialogElement | null>(null);
	let draft = $state('');

	const args = $derived({ code: membership.code, token: membership.token });

	async function run(action: () => Promise<void>, failure: string) {
		menu?.hidePopover();
		try {
			await action();
		} catch {
			toast.show(failure, 'error');
		}
	}

	const leave = () =>
		run(async () => {
			if (!confirm('Leave this group? Your schedule disappears from it.')) return;
			await leaveGroup(args);
			friends.remove(membership.code);
			await goto(resolve('map/planner/friends'));
		}, "Couldn't leave the group.");

	const reset = () =>
		run(async () => {
			if (!confirm('Get a new link? The old link stops working for everyone.')) return;
			const { code } = await resetLink(args);
			friends.add({ ...membership, code });
			friends.remove(membership.code);
			await goto(resolve(`map/planner/friends/${code}`));
			toast.show('New link ready. Share it with your group.', 'success');
		}, "Couldn't reset the link.");

	const rename = () =>
		run(async () => {
			await renameGroup({ ...args, name: draft });
			friends.add({ ...membership, groupName: draft.trim() });
			dialog?.close();
		}, "Couldn't rename the group.");

	function openRename() {
		menu?.hidePopover();
		draft = name;
		dialog?.showModal();
	}
</script>

<button
	type="button"
	class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink hover:bg-border"
	popovertarget="group-menu"
	style="anchor-name: --group-menu"
	aria-label="Group options"
>
	<Ellipsis size={20} aria-hidden="true" />
</button>

<div
	id="group-menu"
	popover
	bind:this={menu}
	class="menu fixed m-0 min-w-[12rem] rounded-xl p-1 [position-anchor:--group-menu]"
>
	<button
		type="button"
		class="block min-h-11 w-full cursor-pointer rounded-lg border-0 px-3 py-0 text-left text-[0.9375rem]"
		onclick={() => (menu?.hidePopover(), onInvite())}>Copy invite link</button
	>
	{#if isOwner}
		<button
			type="button"
			class="block min-h-11 w-full cursor-pointer rounded-lg border-0 px-3 py-0 text-left text-[0.9375rem]"
			onclick={openRename}>Rename group</button
		>
		<button
			type="button"
			class="block min-h-11 w-full cursor-pointer rounded-lg border-0 px-3 py-0 text-left text-[0.9375rem]"
			onclick={reset}>Get a new link</button
		>
	{/if}
	<button
		type="button"
		class="block min-h-11 w-full cursor-pointer rounded-lg border-0 px-3 py-0 text-left text-[0.9375rem]"
		onclick={leave}>Leave group</button
	>
</div>

<dialog
	bind:this={dialog}
	class="rename w-[min(22rem,calc(100%-2rem))] rounded-2xl border-0 p-4"
	aria-labelledby="rename-title"
>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			void rename();
		}}
	>
		<h2 id="rename-title" class="mx-0 mt-0 mb-3 text-[1.0625rem] font-semibold">Rename group</h2>
		<input
			bind:value={draft}
			maxlength="40"
			required
			aria-label="Group name"
			class="box-border min-h-11 w-full rounded-lg px-3 py-0 text-[1rem]"
		/>
		<div class="mt-3 flex justify-end gap-2">
			<button
				type="button"
				class="min-h-11 cursor-pointer rounded-full border-0 px-4 py-0 text-[0.9375rem]"
				onclick={() => dialog?.close()}>Cancel</button
			>
			<button
				type="submit"
				class="save min-h-11 cursor-pointer rounded-full border-0 px-4 py-0 text-[0.9375rem] font-semibold"
				>Save</button
			>
		</div>
	</form>
</dialog>

<style>
	.menu {
		inset: auto;
		top: 7.5rem;
		right: 1.25rem;
		top: anchor(bottom);
		right: anchor(right);
		border: 1px solid var(--color-border);
		background: var(--color-elevated);
		box-shadow: var(--shadow-md);
	}

	.menu button {
		background: transparent;
		color: var(--color-ink);
	}

	.menu button:hover {
		background: var(--color-border);
	}

	.rename {
		background: var(--color-elevated);
		color: var(--color-ink);
		box-shadow: var(--shadow-lg);
	}

	.rename::backdrop {
		background: hsl(0 0% 0% / 0.35);
	}

	.rename input {
		border: 1px solid var(--color-border-input);
	}

	.rename button {
		background: transparent;
		color: var(--color-ink);
	}

	.rename .save {
		background: var(--theme-accent-fill, #7b1113);
		color: #fff;
	}
</style>
