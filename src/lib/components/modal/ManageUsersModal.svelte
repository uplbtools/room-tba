<script lang="ts">
	import { onMount } from 'svelte';
	import LoadingIndicator from '#lib/components/LoadingIndicator.svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import { fade, fly } from 'svelte/transition';
	import { X, Users } from '@lucide/svelte';
	import { getAdminAuthStore, getToast } from '#lib/utils/context.js';
	import { modalContentDismiss, modalContentReveal, overlayFade } from '#lib/utils/motion.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import EntityEditorFormField from '#lib/components/editor/EntityEditorFormField.svelte';
	import EntityEditorSubmitButton from '#lib/components/editor/EntityEditorSubmitButton.svelte';
	import EntityEditorMessage from '#lib/components/editor/EntityEditorMessage.svelte';
	import '../editor/entity-editor.css';
	import { MediaQuery } from 'svelte/reactivity';

	const adminAuthStore = getAdminAuthStore();
	const toastStore = getToast();
	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	type ManagedUser = {
		id: number;
		username: string;
		displayName: string;
		email: string | null;
		role: 'admin' | 'editor' | 'contributor';
		isActive: boolean;
	};

	let frameEl = $state<HTMLDivElement | null>(null);
	let users = $state<ManagedUser[] | null>(null);
	let loadError = $state<string | null>(null);
	let rowError = $state<string | null>(null);
	let savingUserId = $state<number | null>(null);

	type PendingInvite = { id: number; email: string; role: ManagedUser['role']; expiresAt: string };
	let invites = $state<PendingInvite[]>([]);

	type AccessRequest = { id: number; displayName: string; username: string; message: string };
	let accessRequests = $state<AccessRequest[]>([]);

	let showCreateForm = $state(false);
	let newDisplayName = $state('');
	let newEmail = $state('');
	let newRole = $state<'admin' | 'editor' | 'contributor'>('editor');
	let creating = $state(false);
	let createError = $state<string | null>(null);
	let manualInviteUrl = $state<string | null>(null);

	async function loadUsers() {
		loadError = null;
		try {
			const res = await fetch('/api/admin/users', { credentials: 'same-origin' });
			if (!res.ok) {
				loadError = "Couldn't load users.";
				return;
			}
			const data = (await res.json()) as {
				users: ManagedUser[];
				invites?: PendingInvite[];
				accessRequests?: AccessRequest[];
			};
			users = data.users;
			invites = data.invites ?? [];
			accessRequests = data.accessRequests ?? [];
		} catch {
			loadError = 'Network error loading users.';
		}
	}

	onMount(() => void loadUsers());

	function close() {
		adminAuthStore.closeManageUsers();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}

	$effect(() => {
		if (!frameEl) return;
		return trapFocus(frameEl, { onEscape: close });
	});

	async function changeRole(user: ManagedUser, role: ManagedUser['role']) {
		if (role === user.role) return;
		savingUserId = user.id;
		rowError = null;
		try {
			const res = await fetch(`/api/admin/users/${user.id}`, {
				method: 'PATCH',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ role })
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				rowError = data.error ?? "Couldn't update role.";
				return;
			}
			users = (users ?? []).map((u) => (u.id === user.id ? { ...u, role } : u));
		} catch {
			rowError = 'Network error. Try again.';
		} finally {
			savingUserId = null;
		}
	}

	async function toggleActive(user: ManagedUser) {
		savingUserId = user.id;
		rowError = null;
		try {
			const res = await fetch(`/api/admin/users/${user.id}`, {
				method: 'PATCH',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ isActive: !user.isActive })
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				rowError = data.error ?? "Couldn't update account.";
				return;
			}
			users = (users ?? []).map((u) => (u.id === user.id ? { ...u, isActive: !user.isActive } : u));
		} catch {
			rowError = 'Network error. Try again.';
		} finally {
			savingUserId = null;
		}
	}

	async function decideRequest(id: number, decision: 'approved' | 'declined') {
		savingUserId = id;
		rowError = null;
		try {
			const res = await fetch(`/api/admin/access-requests/${id}`, {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ decision })
			});
			if (!res.ok) {
				const data = (await res.json().catch(() => ({}))) as { error?: string };
				rowError = data.error ?? "Couldn't update the request.";
			}
			await loadUsers();
		} catch {
			rowError = 'Network error. Try again.';
		} finally {
			savingUserId = null;
		}
	}

	async function revokeInvite(id: number) {
		rowError = null;
		try {
			const res = await fetch(`/api/admin/users/invite?id=${id}`, {
				method: 'DELETE',
				credentials: 'same-origin'
			});
			if (!res.ok) {
				rowError = "Couldn't revoke the invite.";
				return;
			}
			invites = invites.filter((invite) => invite.id !== id);
		} catch {
			rowError = 'Network error. Try again.';
		}
	}

	async function sendInvite() {
		creating = true;
		createError = null;
		manualInviteUrl = null;
		try {
			const res = await fetch('/api/admin/users/invite', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					email: newEmail,
					displayName: newDisplayName || undefined,
					role: newRole
				})
			});
			const data = (await res.json().catch(() => ({}))) as {
				error?: string;
				emailed?: boolean;
				inviteUrl?: string | null;
			};
			if (!res.ok) {
				createError = data.error ?? "Couldn't send the invite.";
				return;
			}
			if (data.emailed) {
				toastStore.show(`Invite sent to ${newEmail}.`, 'success');
				showCreateForm = false;
			} else {
				manualInviteUrl = data.inviteUrl ?? null;
			}
			newDisplayName = '';
			newEmail = '';
			newRole = 'editor';
			await loadUsers();
		} catch {
			createError = 'Network error. Try again.';
		} finally {
			creating = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	class="settings-overlay fixed inset-0 z-[var(--z-login-modal,200)] flex items-center justify-center p-4"
	transition:fade={overlayFade(reducedMotion.current)}
>
	<div
		bind:this={frameEl}
		class="settings-frame flex max-h-[min(38rem,90vh)] w-[min(28rem,100%)] flex-col overflow-hidden rounded-xl"
		role="dialog"
		aria-modal="true"
		aria-labelledby="manage-users-title"
		in:fly={modalContentReveal(reducedMotion.current)}
		out:fly={modalContentDismiss(reducedMotion.current)}
	>
		<header class="settings-header flex items-center justify-between px-4 py-3">
			<div class="settings-title flex items-center gap-2 font-semibold" id="manage-users-title">
				<Users size={16} aria-hidden="true" />
				<span>Manage users</span>
			</div>
			<IconButton size="sm" shape="rounded" label="Close" onclick={close}>
				<X size={18} aria-hidden="true" />
			</IconButton>
		</header>

		<div class="flex flex-col gap-4 overflow-y-auto p-4">
			{#if loadError}
				<EntityEditorMessage variant="error" message={loadError} />
			{:else if !users}
				<p class="settings-loading m-0"><LoadingIndicator /></p>
			{:else}
				{#if rowError}
					<EntityEditorMessage variant="error" message={rowError} />
				{/if}
				<ul class="m-0 flex list-none flex-col gap-2 p-0">
					{#each users as user (user.id)}
						<li
							class={[
								'user-row flex items-center gap-2 rounded-lg p-2',
								!user.isActive && 'opacity-55'
							]}
						>
							<div class="user-row-info flex min-w-0 flex-auto flex-col">
								<strong class="text-[0.8125rem]">{user.displayName}</strong>
								<small class="truncate text-[0.6875rem]"
									>{user.username}{user.email ? ` · ${user.email}` : ''}</small
								>
							</div>
							<select
								value={user.role}
								disabled={savingUserId === user.id}
								onchange={(e) =>
									changeRole(
										user,
										(e.currentTarget as HTMLSelectElement).value as ManagedUser['role']
									)}
							>
								<option value="admin">Admin</option>
								<option value="editor">Editor</option>
								<option value="contributor">Contributor</option>
							</select>
							<button
								type="button"
								class="settings-link-btn cursor-pointer border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
								disabled={savingUserId === user.id}
								onclick={() => toggleActive(user)}
							>
								{user.isActive ? 'Deactivate' : 'Reactivate'}
							</button>
						</li>
					{/each}
				</ul>

				{#if accessRequests.length > 0}
					<section class="settings-section flex-col">
						<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Editor access requests</h3>
						<ul class="m-0 flex list-none flex-col gap-2 p-0">
							{#each accessRequests as request (request.id)}
								<li class="user-row flex items-center gap-2 rounded-lg p-2">
									<div class="user-row-info flex min-w-0 flex-auto flex-col">
										<strong class="text-[0.8125rem]">{request.displayName}</strong>
										<small class="truncate text-[0.6875rem]">{request.username}</small>
										<p class="mx-0 mt-1 mb-0 text-[0.75rem] wrap-anywhere whitespace-pre-wrap">
											{request.message}
										</p>
									</div>
									<button
										type="button"
										class="settings-link-btn cursor-pointer border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
										disabled={savingUserId === request.id}
										onclick={() => decideRequest(request.id, 'declined')}
									>
										Decline
									</button>
									<button
										type="button"
										class="settings-link-btn cursor-pointer border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
										disabled={savingUserId === request.id}
										onclick={() => decideRequest(request.id, 'approved')}
									>
										Make editor
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if invites.length > 0}
					<section class="settings-section flex-col">
						<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Pending invites</h3>
						<ul class="m-0 flex list-none flex-col gap-2 p-0">
							{#each invites as invite (invite.id)}
								<li class="user-row flex items-center gap-2 rounded-lg p-2">
									<div class="user-row-info flex min-w-0 flex-auto flex-col">
										<strong class="text-[0.8125rem]">{invite.email}</strong>
										<small class="truncate text-[0.6875rem]">
											{invite.role}, expires {new Date(
												`${invite.expiresAt.replace(' ', 'T')}Z`
											).toLocaleDateString()}
										</small>
									</div>
									<button
										type="button"
										class="settings-link-btn cursor-pointer border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
										onclick={() => revokeInvite(invite.id)}
									>
										Revoke
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if !showCreateForm}
					<EntityEditorSubmitButton
						label="Invite admin / editor"
						variant="secondary"
						onclick={() => (showCreateForm = true)}
					/>
				{:else}
					<section class="settings-section entity-editor-form flex-col">
						<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Invite admin / editor</h3>
						<EntityEditorFormField label="Display name" inputId="new-user-display-name">
							{#snippet control()}
								<input id="new-user-display-name" bind:value={newDisplayName} disabled={creating} />
							{/snippet}
						</EntityEditorFormField>
						<EntityEditorFormField label="Email" inputId="new-user-email">
							{#snippet control()}
								<input id="new-user-email" type="email" bind:value={newEmail} disabled={creating} />
							{/snippet}
						</EntityEditorFormField>
						<EntityEditorFormField label="Role" inputId="new-user-role">
							{#snippet control()}
								<select id="new-user-role" bind:value={newRole} disabled={creating}>
									<option value="admin">Admin</option>
									<option value="editor">Editor</option>
									<option value="contributor">Contributor</option>
								</select>
							{/snippet}
						</EntityEditorFormField>
						{#if createError}
							<EntityEditorMessage variant="error" message={createError} />
						{/if}
						{#if manualInviteUrl}
							<EntityEditorMessage
								variant="error"
								message="The invite email couldn't be sent. Share this one-time link with them directly."
							/>
							<input
								readonly
								value={manualInviteUrl}
								aria-label="Invite link"
								onfocus={(e) => e.currentTarget.select()}
							/>
						{/if}
						<div class="flex flex-wrap gap-2">
							<EntityEditorSubmitButton
								label="Send invite"
								savingLabel="Sending…"
								saving={creating}
								disabled={!newEmail.trim()}
								onclick={sendInvite}
							/>
							<EntityEditorSubmitButton
								label="Cancel"
								variant="secondary"
								disabled={creating}
								onclick={() => {
									showCreateForm = false;
									manualInviteUrl = null;
								}}
							/>
						</div>
					</section>
				{/if}
			{/if}
		</div>
	</div>
</div>

<style>
	.settings-overlay {
		background-color: rgba(8, 12, 22, 0.55);
	}
	.settings-frame {
		background: var(--theme-surface, white);
		box-shadow: 0 18px 38px rgba(0, 0, 0, 0.3);
	}
	.settings-header {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}
	.settings-title {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}
	.settings-loading {
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
	/* display/gap stay here: .entity-editor-form (entity-editor.css, unlayered) sets them too. */
	.settings-section {
		display: flex;
		gap: 0.5rem;
	}
	.settings-section h3 {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.settings-link-btn {
		background: none;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.user-row {
		border: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}
	.user-row-info small {
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
</style>
