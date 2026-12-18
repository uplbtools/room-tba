<script lang="ts">
	import { onMount } from 'svelte';
	import LoadingIndicator from '#lib/components/LoadingIndicator.svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import { fade, fly } from 'svelte/transition';
	import { X, User2 } from '@lucide/svelte';
	import { modalContentDismiss, modalContentReveal, overlayFade } from '#lib/utils/motion.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import EntityEditorFormField from '#lib/components/editor/EntityEditorFormField.svelte';
	import EntityEditorSubmitButton from '#lib/components/editor/EntityEditorSubmitButton.svelte';
	import EntityEditorMessage from '#lib/components/editor/EntityEditorMessage.svelte';
	import AccessRequestForm from '#lib/components/AccessRequestForm.svelte';
	import ImageUpload from '#lib/components/editor/ImageUpload.svelte';
	import './editor/entity-editor.css';
	import { MediaQuery } from 'svelte/reactivity';
	import { getAdminAuthStore, getToast } from '#lib/utils/context.js';
	import { getDigestEnabled, setDigestEnabled } from '#lib/functions/email.remote.js';

	const adminAuthStore = getAdminAuthStore();
	const toastStore = getToast();

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	type Profile = {
		username: string;
		displayName: string;
		email: string | null;
		emailVerified: boolean;
		role: 'admin' | 'editor' | 'contributor';
		hasPassword: boolean;
		linkedGoogle: boolean;
		avatarUrl: string | null;
		profileUrl: string | null;
		showInCredits: boolean;
	};

	type Contribution = {
		id: number;
		entityLabel: string;
		createdAt: string;
	};

	let frameEl = $state<HTMLDivElement | null>(null);
	let profile = $state<Profile | null>(null);
	let loadError = $state<string | null>(null);
	let contributions = $state<Contribution[]>([]);
	let contributionsError = $state<string | null>(null);

	let displayNameDraft = $state('');
	let avatarUrlDraft = $state('');
	let profileUrlDraft = $state('');
	let showInCreditsDraft = $state(true);
	let savingProfile = $state(false);
	let profileError = $state<string | null>(null);
	let profileSaved = $state(false);

	let newEmailDraft = $state('');
	let showChangeEmail = $state(false);
	let emailRequestPending = $state(false);
	let emailRequestSent = $state(false);
	let emailError = $state<string | null>(null);
	let resendingVerification = $state(false);
	let verificationSent = $state(false);
	let verificationError = $state<string | null>(null);

	let currentPasswordDraft = $state('');
	let newPasswordDraft = $state('');
	let savingPassword = $state(false);
	let passwordError = $state<string | null>(null);
	let passwordSaved = $state(false);

	let unlinkingGoogle = $state(false);
	let signingOutEverywhere = $state(false);
	let signOutError = $state<string | null>(null);
	let digestError = $state<string | null>(null);
	let savingDigest = $state(false);

	async function toggleDigest(enabled: boolean) {
		savingDigest = true;
		digestError = null;
		try {
			await setDigestEnabled(enabled);
		} catch {
			digestError = "Couldn't save. Try again.";
			await getDigestEnabled().refresh();
		} finally {
			savingDigest = false;
		}
	}
	let identityError = $state<string | null>(null);

	let showDeleteConfirm = $state(false);
	let deletePasswordDraft = $state('');
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);

	async function loadProfile() {
		loadError = null;
		contributionsError = null;
		contributions = [];
		try {
			const res = await fetch('/api/account/me', { credentials: 'same-origin' });
			if (!res.ok) {
				loadError = "Couldn't load your account.";
				return;
			}
			profile = (await res.json()) as Profile;
			displayNameDraft = profile.displayName;
			avatarUrlDraft = profile.avatarUrl ?? '';
			profileUrlDraft = profile.profileUrl ?? '';
			showInCreditsDraft = profile.showInCredits;

			const contributionsRes = await fetch('/api/contributions/mine', {
				credentials: 'same-origin'
			});
			if (contributionsRes.ok) {
				const data = (await contributionsRes.json()) as {
					contributions?: Contribution[];
				};
				contributions = data.contributions ?? [];
			} else {
				contributionsError = "Couldn't load your contributions.";
			}
		} catch {
			loadError = 'Network error loading your account.';
		}
	}

	onMount(() => void loadProfile());

	function close() {
		adminAuthStore.closeAccountSettings();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}

	$effect(() => {
		if (!frameEl) return;
		return trapFocus(frameEl, { onEscape: close });
	});

	async function saveProfile() {
		if (!profile) return;
		savingProfile = true;
		profileError = null;
		profileSaved = false;
		try {
			const res = await fetch('/api/account/me', {
				method: 'PATCH',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					displayName: displayNameDraft,
					avatarUrl: avatarUrlDraft,
					profileUrl: profileUrlDraft,
					showInCredits: showInCreditsDraft
				})
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				profileError = data.error ?? "Couldn't save profile.";
				return;
			}
			profile = {
				...profile,
				displayName: displayNameDraft.trim(),
				avatarUrl: avatarUrlDraft.trim() || null,
				profileUrl: profileUrlDraft.trim() || null,
				showInCredits: showInCreditsDraft
			};
			await adminAuthStore.refresh();
			profileSaved = true;
			setTimeout(() => {
				profileSaved = false;
			}, 1800);
		} catch {
			profileError = 'Network error. Try again.';
		} finally {
			savingProfile = false;
		}
	}

	async function requestEmailChange() {
		emailRequestPending = true;
		emailError = null;
		emailRequestSent = false;
		try {
			const res = await fetch('/api/account/request-email-change', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ newEmail: newEmailDraft })
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				emailError = data.error ?? "Couldn't send confirmation email.";
				return;
			}
			emailRequestSent = true;
			newEmailDraft = '';
		} catch {
			emailError = 'Network error. Try again.';
		} finally {
			emailRequestPending = false;
		}
	}

	async function resendVerification() {
		resendingVerification = true;
		verificationError = null;
		try {
			const res = await fetch('/api/account/resend-verification', {
				method: 'POST',
				credentials: 'same-origin'
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				verificationError = data.error ?? "Couldn't send a confirmation link.";
				return;
			}
			verificationSent = true;
		} catch {
			verificationError = 'Network error. Try again.';
		} finally {
			resendingVerification = false;
		}
	}

	async function savePassword() {
		if (!profile) return;
		savingPassword = true;
		passwordError = null;
		passwordSaved = false;
		try {
			const res = await fetch('/api/account/change-password', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					currentPassword: profile.hasPassword ? currentPasswordDraft : undefined,
					newPassword: newPasswordDraft
				})
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				passwordError = data.error ?? "Couldn't change password.";
				return;
			}
			currentPasswordDraft = '';
			newPasswordDraft = '';
			profile = { ...profile, hasPassword: true };
			passwordSaved = true;
			setTimeout(() => {
				passwordSaved = false;
			}, 1800);
		} catch {
			passwordError = 'Network error. Try again.';
		} finally {
			savingPassword = false;
		}
	}

	async function connectGoogle() {
		identityError = null;
		const err = await adminAuthStore.linkGoogle();
		if (err) identityError = err;
	}

	async function disconnectGoogle() {
		if (!profile) return;
		unlinkingGoogle = true;
		identityError = null;
		try {
			const res = await fetch('/api/account/unlink-google', {
				method: 'POST',
				credentials: 'same-origin'
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				identityError = data.error ?? "Couldn't disconnect Google.";
				return;
			}
			profile = { ...profile, linkedGoogle: false };
			toastStore.show('Google account disconnected.', 'success');
		} catch {
			identityError = 'Network error. Try again.';
		} finally {
			unlinkingGoogle = false;
		}
	}

	async function signOutEverywhere() {
		signingOutEverywhere = true;
		signOutError = null;
		try {
			const res = await fetch('/api/account/sign-out-everywhere', {
				method: 'POST',
				credentials: 'same-origin'
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				signOutError = data.error ?? "Couldn't sign out of all devices.";
				return;
			}
			close();
			await adminAuthStore.logout();
			toastStore.show("You're signed out of all devices.", 'success');
		} catch {
			signOutError = 'Network error. Try again.';
		} finally {
			signingOutEverywhere = false;
		}
	}

	function downloadExport() {
		window.open('/api/account/export', '_blank', 'noopener,noreferrer');
	}

	async function confirmDelete() {
		if (!profile) return;
		deleting = true;
		deleteError = null;
		try {
			const res = await fetch('/api/account/delete', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					currentPassword: profile.hasPassword ? deletePasswordDraft : undefined
				})
			});
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				deleteError = data.error ?? "Couldn't delete account.";
				return;
			}
			close();
			await adminAuthStore.logout();
			toastStore.show('Your account has been deleted.', 'success');
		} catch {
			deleteError = 'Network error. Try again.';
		} finally {
			deleting = false;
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
		class="settings-frame flex max-h-[min(38rem,90vh)] w-[min(26rem,100%)] flex-col overflow-hidden rounded-xl"
		role="dialog"
		aria-modal="true"
		aria-labelledby="account-settings-title"
		in:fly={modalContentReveal(reducedMotion.current)}
		out:fly={modalContentDismiss(reducedMotion.current)}
	>
		<header class="settings-header flex items-center justify-between px-4 py-3">
			<div class="settings-title flex items-center gap-2 font-semibold" id="account-settings-title">
				<User2 size={16} aria-hidden="true" />
				<span>Account settings</span>
			</div>
			<IconButton size="sm" shape="rounded" label="Close account settings" onclick={close}>
				<X size={18} aria-hidden="true" />
			</IconButton>
		</header>

		<div class="settings-body flex flex-col gap-5 overflow-y-auto p-4">
			{#if loadError}
				<EntityEditorMessage variant="error" message={loadError} />
			{:else if !profile}
				<p class="settings-loading m-0"><LoadingIndicator /></p>
			{:else}
				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Profile</h3>
					<EntityEditorFormField label="Username" inputId="account-username">
						{#snippet control()}
							<input id="account-username" value={profile?.username ?? ''} disabled />
						{/snippet}
					</EntityEditorFormField>
					<EntityEditorFormField label="Role" inputId="account-role">
						{#snippet control()}
							<input id="account-role" value={profile?.role ?? ''} disabled />
						{/snippet}
					</EntityEditorFormField>
					<EntityEditorFormField label="Display name" inputId="account-display-name">
						{#snippet control()}
							<input
								id="account-display-name"
								bind:value={displayNameDraft}
								disabled={savingProfile}
							/>
						{/snippet}
					</EntityEditorFormField>
					<ImageUpload
						inputId="account-avatar-upload"
						label="Profile photo"
						endpoint="/api/account/avatar"
						bind:value={avatarUrlDraft}
						disabled={savingProfile}
					/>
					<EntityEditorFormField
						label="Avatar URL"
						inputId="account-avatar-url"
						hint="Optional HTTPS image URL shown in public credits. Uploading a profile photo fills this field."
					>
						{#snippet control()}
							<input
								id="account-avatar-url"
								type="url"
								placeholder="https://example.com/avatar.png"
								bind:value={avatarUrlDraft}
								disabled={savingProfile}
							/>
						{/snippet}
					</EntityEditorFormField>
					<EntityEditorFormField
						label="Profile URL"
						inputId="account-profile-url"
						hint="Optional HTTPS link shown from your public credit."
					>
						{#snippet control()}
							<input
								id="account-profile-url"
								type="url"
								placeholder="https://example.com"
								bind:value={profileUrlDraft}
								disabled={savingProfile}
							/>
						{/snippet}
					</EntityEditorFormField>
					<label class="flex items-center gap-2 text-[0.875rem]">
						<input type="checkbox" bind:checked={showInCreditsDraft} disabled={savingProfile} />
						Show my contributions in public credits
					</label>
					{#if profileError}
						<EntityEditorMessage variant="error" message={profileError} />
					{/if}
					{#if profileSaved}
						<EntityEditorMessage variant="success" message="Profile saved." />
					{/if}
					<EntityEditorSubmitButton
						label="Save profile"
						savingLabel="Saving…"
						saving={savingProfile}
						disabled={displayNameDraft.trim() === profile.displayName &&
							avatarUrlDraft.trim() === (profile.avatarUrl ?? '') &&
							profileUrlDraft.trim() === (profile.profileUrl ?? '') &&
							showInCreditsDraft === profile.showInCredits}
						onclick={saveProfile}
					/>

					<section
						class="contributions-section mx-0 my-4"
						aria-labelledby="my-contributions-heading"
					>
						<h4 id="my-contributions-heading" class="mx-0 mt-0 mb-2">My contributions</h4>
						{#if contributionsError}
							<p class="mx-0 mt-0 mb-2 text-[0.875rem]">{contributionsError}</p>
						{:else if contributions.length === 0}
							<p class="mx-0 mt-0 mb-2 text-[0.875rem]">Your approved edits will appear here.</p>
						{:else}
							<ul class="m-0 grid list-none gap-1.5 p-0">
								{#each contributions as contribution (contribution.id)}
									<li class="flex justify-between gap-3 text-[0.875rem]">
										<span>{contribution.entityLabel}</span>
										<time class="flex-none" datetime={contribution.createdAt}>
											{new Date(contribution.createdAt).toLocaleDateString()}
										</time>
									</li>
								{/each}
							</ul>
						{/if}
					</section>

					<EntityEditorFormField
						label="Email"
						inputId="account-email"
						hint={profile.email
							? profile.emailVerified
								? 'Confirmed'
								: 'Not confirmed. Confirm it to reset your password by email.'
							: undefined}
					>
						{#snippet control()}
							<input id="account-email" value={profile?.email ?? '(none)'} disabled />
						{/snippet}
					</EntityEditorFormField>
					{#if profile.email && !profile.emailVerified}
						{#if verificationError}
							<EntityEditorMessage variant="error" message={verificationError} />
						{/if}
						{#if verificationSent}
							<EntityEditorMessage
								variant="success"
								message="Check your inbox for a confirmation link."
							/>
						{:else}
							<button
								type="button"
								class="settings-link-btn cursor-pointer self-start border-none p-0 text-[0.8125rem] font-semibold underline underline-offset-2"
								disabled={resendingVerification}
								onclick={resendVerification}
							>
								{resendingVerification ? 'Sending…' : 'Send confirmation link'}
							</button>
						{/if}
					{/if}
					{#if !showChangeEmail}
						<button
							type="button"
							class="settings-link-btn cursor-pointer self-start border-none p-0 text-[0.8125rem] font-semibold underline underline-offset-2"
							onclick={() => (showChangeEmail = true)}
						>
							Change email
						</button>
					{:else}
						<EntityEditorFormField label="New email" inputId="account-new-email">
							{#snippet control()}
								<input
									id="account-new-email"
									type="email"
									bind:value={newEmailDraft}
									disabled={emailRequestPending}
								/>
							{/snippet}
						</EntityEditorFormField>
						{#if emailError}
							<EntityEditorMessage variant="error" message={emailError} />
						{/if}
						{#if emailRequestSent}
							<EntityEditorMessage
								variant="success"
								message="Check your new inbox for a confirmation link."
							/>
						{/if}
						<EntityEditorSubmitButton
							label="Send confirmation link"
							savingLabel="Sending…"
							saving={emailRequestPending}
							disabled={!newEmailDraft.trim()}
							onclick={requestEmailChange}
						/>
					{/if}
				</section>

				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">
						{profile.hasPassword ? 'Change password' : 'Set a password'}
					</h3>
					{#if profile.hasPassword}
						<EntityEditorFormField label="Current password" inputId="account-current-password">
							{#snippet control()}
								<input
									id="account-current-password"
									type="password"
									autocomplete="current-password"
									bind:value={currentPasswordDraft}
									disabled={savingPassword}
								/>
							{/snippet}
						</EntityEditorFormField>
					{/if}
					<EntityEditorFormField
						label="New password"
						inputId="account-new-password"
						hint="At least 10 characters."
					>
						{#snippet control()}
							<input
								id="account-new-password"
								type="password"
								autocomplete="new-password"
								bind:value={newPasswordDraft}
								disabled={savingPassword}
							/>
						{/snippet}
					</EntityEditorFormField>
					{#if passwordError}
						<EntityEditorMessage variant="error" message={passwordError} />
					{/if}
					{#if passwordSaved}
						<EntityEditorMessage variant="success" message="Password saved." />
					{/if}
					<EntityEditorSubmitButton
						label={profile.hasPassword ? 'Change password' : 'Set password'}
						savingLabel="Saving…"
						saving={savingPassword}
						disabled={newPasswordDraft.length < 10 ||
							(profile.hasPassword && !currentPasswordDraft)}
						onclick={savePassword}
					/>
				</section>

				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Connected accounts</h3>
					{#if identityError}
						<EntityEditorMessage variant="error" message={identityError} />
					{/if}
					{#if profile.linkedGoogle}
						<p class="settings-status m-0 text-[0.8125rem]">Google is connected.</p>
						<EntityEditorSubmitButton
							label="Disconnect Google"
							savingLabel="Disconnecting…"
							saving={unlinkingGoogle}
							disabled={!profile.hasPassword}
							variant="secondary"
							onclick={disconnectGoogle}
						/>
						{#if !profile.hasPassword}
							<p class="field-hint">Set a password first to disconnect Google.</p>
						{/if}
					{:else}
						<EntityEditorSubmitButton
							label="Connect Google"
							variant="secondary"
							onclick={connectGoogle}
						/>
					{/if}
				</section>

				{#if profile.role === 'contributor'}
					<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
						<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Editor access</h3>
						<AccessRequestForm />
					</section>
				{/if}

				{#if profile.role !== 'contributor'}
					<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
						<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Email notifications</h3>
						<svelte:boundary>
							{#snippet pending()}
								<LoadingIndicator />
							{/snippet}
							{#snippet failed()}
								<EntityEditorMessage
									variant="error"
									message="Couldn't load your email preferences."
								/>
							{/snippet}
							<label class="flex items-center gap-2 text-[0.875rem]">
								<input
									type="checkbox"
									checked={await getDigestEnabled()}
									disabled={savingDigest}
									onchange={(event) => toggleDigest(event.currentTarget.checked)}
								/>
								Daily review digest
							</label>
						</svelte:boundary>
						<p class="field-hint">A morning summary of suggestions waiting for review.</p>
						{#if digestError}
							<EntityEditorMessage variant="error" message={digestError} />
						{/if}
					</section>
				{/if}

				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Signed-in devices</h3>
					<p class="field-hint">
						Sign out everywhere, this device included, if you used a shared computer or think
						someone else has access.
					</p>
					{#if signOutError}
						<EntityEditorMessage variant="error" message={signOutError} />
					{/if}
					<EntityEditorSubmitButton
						label="Sign out of all devices"
						savingLabel="Signing out…"
						saving={signingOutEverywhere}
						variant="secondary"
						onclick={signOutEverywhere}
					/>
				</section>

				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Data &amp; privacy</h3>
					<EntityEditorSubmitButton
						label="Download my data"
						variant="secondary"
						onclick={downloadExport}
					/>
				</section>

				<section class="settings-section entity-editor-form flex-col pb-4 last:pb-0">
					<h3 class="mx-0 mt-0 mb-1 text-[0.875rem] font-bold">Delete account</h3>
					{#if !showDeleteConfirm}
						<button
							type="button"
							class="settings-link-btn settings-link-btn--danger cursor-pointer self-start border-none p-0 text-[0.8125rem] font-semibold underline underline-offset-2"
							onclick={() => (showDeleteConfirm = true)}
						>
							Delete my account
						</button>
					{:else}
						<div class="settings-danger-zone flex flex-col gap-2 rounded-lg p-3">
							<p class="m-0 text-[0.8125rem]">
								This deactivates your account and removes your email, display name, and password.
								Your past proposals and edit history stay on record, attributed to a deleted user.
							</p>
							{#if profile.hasPassword}
								<EntityEditorFormField label="Confirm password" inputId="account-delete-password">
									{#snippet control()}
										<input
											id="account-delete-password"
											type="password"
											bind:value={deletePasswordDraft}
											disabled={deleting}
										/>
									{/snippet}
								</EntityEditorFormField>
							{/if}
							{#if deleteError}
								<EntityEditorMessage variant="error" message={deleteError} />
							{/if}
							<div class="flex flex-wrap gap-2">
								<EntityEditorSubmitButton
									label="Permanently delete my account"
									savingLabel="Deleting…"
									saving={deleting}
									disabled={profile.hasPassword && !deletePasswordDraft}
									variant="danger"
									onclick={confirmDelete}
								/>
								<EntityEditorSubmitButton
									label="Cancel"
									variant="secondary"
									disabled={deleting}
									onclick={() => (showDeleteConfirm = false)}
								/>
							</div>
						</div>
					{/if}
				</section>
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
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 93%));
	}
	.settings-section:last-child {
		border-bottom: none;
	}
	/* Shared entity-editor input geometry comes from entity-editor.css via the
     entity-editor-form class; the rules below only add what it lacks. */
	.settings-body :global(.field-hint) {
		margin: 0;
		font-size: 0.75rem;
		line-height: 1.4;
		color: var(--theme-text-muted, hsl(0, 0%, 45%));
	}
	.settings-body :global(.editor-field input:disabled) {
		background: var(--theme-surface-2, hsl(0, 0%, 96%));
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}
	.settings-body :global(.editor-field input:focus-visible) {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}
	.settings-section h3 {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.settings-status {
		color: var(--theme-text-2, hsl(0, 0%, 35%));
	}
	.settings-link-btn {
		background: none;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.contributions-section p {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.contributions-section time {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}
	.settings-link-btn--danger {
		color: var(--theme-accent-text, #9a1b1b);
	}
	.settings-danger-zone {
		border: 1px solid #f0c9c9;
		background: var(--theme-accent-soft, #fdf6f6);
	}
	.settings-danger-zone p {
		color: var(--theme-text-2, hsl(0, 0%, 30%));
	}
</style>
