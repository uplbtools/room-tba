<script lang="ts">
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import LogOut from '@lucide/svelte/icons/log-out';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Settings from '@lucide/svelte/icons/settings';
	import Users from '@lucide/svelte/icons/users';
	import {
		getAdminAuthStore,
		getMapEditStore,
		getProposalsStore,
		getToast
	} from '#lib/utils/context.js';

	type Props = {
		onclose?: () => void;
	};

	let { onclose }: Props = $props();

	const adminAuthStore = getAdminAuthStore();
	const proposalsStore = getProposalsStore();
	const toastStore = getToast();
	const mapEdit = getMapEditStore();

	const adminLabel = $derived(adminAuthStore.displayName ?? adminAuthStore.username ?? 'editor');
	const roleLabel = $derived(
		adminAuthStore.role === 'admin'
			? 'Admin'
			: adminAuthStore.role === 'editor'
				? 'Editor'
				: 'Contributor'
	);

	function toggleMapEdit() {
		mapEdit.toggle();
		onclose?.();
	}

	async function handleLogout() {
		mapEdit.close();
		onclose?.();
		await adminAuthStore.logout();
		toastStore.show("You're signed out.", 'info');
	}

	function handleAccountSettings() {
		onclose?.();
		adminAuthStore.openAccountSettings();
	}

	function handleManageUsers() {
		onclose?.();
		adminAuthStore.openManageUsers();
	}
</script>

<section class="editor-shelf" aria-label="Editor controls">
	<div class="editor-shelf-status">
		<ShieldCheck size={16} aria-hidden="true" />
		<div class="editor-shelf-status-copy">
			<strong>Signed in as {roleLabel.toLowerCase()}</strong>
			<small>{adminLabel}</small>
		</div>
		{#if proposalsStore.pendingCount > 0}
			<span class="editor-shelf-badge">{proposalsStore.pendingCount} pending</span>
		{/if}
	</div>

	{#if adminAuthStore.canPublish}
		<button
			type="button"
			class="editor-shelf-action"
			aria-pressed={mapEdit.enabled}
			onclick={toggleMapEdit}
		>
			<Pencil size={16} aria-hidden="true" />
			{mapEdit.enabled ? 'Turn off map edit' : 'Turn on map edit'}
		</button>
		<a class="editor-shelf-action" href="/map/add-event" onclick={onclose}>
			<CalendarPlus size={16} aria-hidden="true" />
			Add event
		</a>
	{/if}

	{#if adminAuthStore.canReview}
		<a class="editor-shelf-action" href="/map/admin/suggestions" onclick={onclose}>
			<ClipboardCheck size={16} aria-hidden="true" />
			Review suggested edits{proposalsStore.pendingCount > 0
				? ` (${proposalsStore.pendingCount})`
				: ''}
		</a>
	{/if}

	<button type="button" class="editor-shelf-action" onclick={handleAccountSettings}>
		<Settings size={16} aria-hidden="true" />
		Account settings
	</button>

	{#if adminAuthStore.role === 'admin'}
		<button type="button" class="editor-shelf-action" onclick={handleManageUsers}>
			<Users size={16} aria-hidden="true" />
			Manage users
		</button>
	{/if}

	<hr class="editor-shelf-divider" />

	<button type="button" class="editor-shelf-action danger" onclick={handleLogout}>
		<LogOut size={16} aria-hidden="true" />
		Sign out
	</button>
</section>

<style>
	.editor-shelf {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 0.375rem;
		box-sizing: border-box;
		min-width: 0;
		width: 100%;
		max-width: 100%;
	}

	.editor-shelf-status {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		color: hsl(160, 84%, 22%);
		font-size: 0.8125rem;
	}

	.editor-shelf-status-copy {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		min-width: 0;
		flex: 1 1 auto;
	}

	.editor-shelf-status-copy small {
		overflow: hidden;
		color: var(--theme-text-muted, hsl(0, 0%, 42%));
		font-size: 0.75rem;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.editor-shelf-badge {
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--theme-accent-fill, hsl(5, 65%, 42%));
		color: white;
		font-size: 0.625rem;
		font-weight: 700;
		line-height: 1;
		padding: 0.2rem 0.45rem;
		white-space: nowrap;
	}

	.editor-shelf-divider {
		grid-column: 1 / -1;
		width: 100%;
		margin: 0.25rem 0;
		border: 0;
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 90%));
	}

	.editor-shelf-action {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 0.375rem;
		width: 100%;
		min-height: 2rem;
		border: 1px solid var(--theme-accent-border, #d8b9ba);
		border-radius: 0.625rem;
		background-color: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		cursor: pointer;
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 700;
		padding: 0.3125rem 0.5rem;
		text-align: left;
		text-decoration: none;
	}

	.editor-shelf-action:hover,
	.editor-shelf-action:focus-visible {
		background-color: var(--theme-accent-soft, hsl(5, 53%, 98%));
	}

	.editor-shelf-action:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: -2px;
	}

	.editor-shelf-action.danger {
		border-color: hsl(0, 70%, 88%);
		color: var(--theme-accent-text, hsl(0, 70%, 38%));
	}
</style>
