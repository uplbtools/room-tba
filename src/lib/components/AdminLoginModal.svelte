<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { X, Lock } from '@lucide/svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import { modalContentDismiss, modalContentReveal, overlayFade } from '#lib/utils/motion.js';
	import { trapFocus } from '#lib/utils/focus-trap.js';
	import EntityEditorFormField from '#lib/components/editor/EntityEditorFormField.svelte';
	import EntityEditorSubmitButton from '#lib/components/editor/EntityEditorSubmitButton.svelte';
	import EntityEditorMessage from '#lib/components/editor/EntityEditorMessage.svelte';
	import CommunityBrandIcon from '#lib/components/community/CommunityBrandIcon.svelte';
	import TurnstileWidget from '#lib/components/TurnstileWidget.svelte';
	import { MESSENGER_MAINTAIN_TARGET } from '#lib/constants/content/links/community.js';
	import './editor/entity-editor.css';
	import { MediaQuery } from 'svelte/reactivity';

	import { isSupabaseConfigured } from '#lib/supabase/env.js';
	import {
		getTurnstileSiteKey,
		isTurnstileWidgetConfigured
	} from '#lib/utils/turnstile/turnstile-client.js';
	import { MIN_CONTRIBUTOR_PASSWORD_LENGTH } from '#lib/auth/contributor-signup.js';
	import { getAdminAuthStore, getToast } from '#lib/utils/context.js';

	const adminAuthStore = getAdminAuthStore();
	const toastStore = getToast();

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
	const loginErrorId = 'admin-login-error';
	const googleEnabled = isSupabaseConfigured();
	const turnstileEnabled = isTurnstileWidgetConfigured();
	const turnstileSiteKey = turnstileEnabled ? getTurnstileSiteKey() : '';

	const OAUTH_ERROR_MESSAGES: Record<string, string> = {
		missing_code: 'Google sign-in was cancelled or incomplete. Try again.',
		oauth_failed: 'Google sign-in failed. Try again.',
		account_unavailable: "This Google account can't be used to sign in. Contact the maintainers."
	};

	type Mode = 'signin' | 'signup';

	let loginFrameEl = $state<HTMLDivElement | null>(null);
	let mode = $state<Mode>(adminAuthStore.loginInitialMode);
	let username = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let signupEmail = $state('');
	let error: string | null = $state(
		adminAuthStore.oauthError
			? (OAUTH_ERROR_MESSAGES[adminAuthStore.oauthError] ?? 'Google sign-in failed. Try again.')
			: null
	);
	let googleLoading = $state(false);
	let turnstileToken = $state<string | null>(null);
	/** Bump to remount Turnstile after a failed siteverify (token is single-use). */
	let turnstileMountKey = $state(0);

	function refreshTurnstile() {
		turnstileToken = null;
		turnstileMountKey += 1;
	}

	const isSignup = $derived(mode === 'signup');

	function switchMode(next: Mode) {
		mode = next;
		error = null;
		password = '';
		confirmPassword = '';
		if (next === 'signup') username = '';
	}

	let showForgotPassword = $state(false);
	let forgotLoginDraft = $state('');
	let forgotPasswordSending = $state(false);
	let forgotPasswordSent = $state(false);
	let forgotPasswordError = $state<string | null>(null);

	async function sendForgotPassword() {
		forgotPasswordSending = true;
		forgotPasswordError = null;
		try {
			const res = await fetch('/api/account/request-password-reset', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ login: forgotLoginDraft })
			});
			if (!res.ok && res.status === 429) {
				const data = await res.json().catch(() => ({}) as { error?: string });
				forgotPasswordError = data.error ?? 'Too many attempts. Wait a bit and try again.';
				return;
			}
			// Always show success — the endpoint never reveals whether the
			// account exists, so neither should the UI.
			forgotPasswordSent = true;
		} catch {
			forgotPasswordError = 'Network error. Try again.';
		} finally {
			forgotPasswordSending = false;
		}
	}

	async function signInWithGoogle() {
		error = null;
		adminAuthStore.oauthError = null;
		googleLoading = true;
		const err = await adminAuthStore.loginWithGoogle();
		if (err) {
			error = err;
			googleLoading = false;
		}
		// On success the browser navigates away to Google.
	}

	async function submit(e: Event) {
		e.preventDefault();
		if (turnstileEnabled && !turnstileToken) {
			error = 'Complete the verification check, then try again.';
			return;
		}
		error = null;

		if (isSignup) {
			if (password !== confirmPassword) {
				error = "Passwords don't match.";
				return;
			}
			const err = await adminAuthStore.signup({
				username,
				password,
				email: signupEmail,
				turnstileToken
			});
			if (err) {
				error = err;
				refreshTurnstile();
				return;
			}
			password = '';
			confirmPassword = '';
			const label = adminAuthStore.displayName ?? adminAuthStore.username ?? 'contributor';
			toastStore.show(`Signed in as ${label}.`, 'success');
			return;
		}

		const err = await adminAuthStore.login(username, password, turnstileToken);
		if (err) {
			error = err;
			refreshTurnstile();
			return;
		}
		password = '';
		const label = adminAuthStore.displayName ?? adminAuthStore.username ?? 'contributor';
		toastStore.show(`Logged in as ${label}.`, 'success');
	}

	function close() {
		adminAuthStore.closeLogin();
		error = null;
		password = '';
		confirmPassword = '';
		signupEmail = '';
		mode = 'signin';
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}

	$effect(() => {
		if (!loginFrameEl) return;
		return trapFocus(loginFrameEl, { onEscape: close });
	});
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	class="login-overlay fixed inset-0 z-[var(--z-login-modal,200)] flex items-center justify-center p-4"
	transition:fade={overlayFade(reducedMotion.current)}
>
	<div
		bind:this={loginFrameEl}
		class="login-frame w-[min(22rem,100%)] overflow-hidden rounded-xl"
		role="dialog"
		aria-modal="true"
		aria-labelledby="admin-login-title"
		in:fly={modalContentReveal(reducedMotion.current)}
		out:fly={modalContentDismiss(reducedMotion.current)}
	>
		<header class="login-header flex items-center justify-between px-4 py-3">
			<div class="login-title flex items-center gap-2 font-semibold" id="admin-login-title">
				<Lock size={16} aria-hidden="true" />
				<span>
					{isSignup ? 'Create contributor account' : 'Contributor sign in'}
				</span>
			</div>
			<IconButton size="sm" shape="rounded" label="Close login" onclick={close}>
				<X size={18} aria-hidden="true" />
			</IconButton>
		</header>
		<form class="login-body entity-editor-form p-4" onsubmit={submit}>
			{#if !showForgotPassword}
				{#if isSignup}
					<p class="login-lead mx-0 mt-0 mb-1 text-[0.8125rem]/[1.45]">
						Create a free contributor account so your proposals are credited to you and your
						username is reserved. Editors and admins sign in here too.
					</p>
				{/if}
				<EntityEditorFormField
					label={isSignup ? 'Username' : 'Username or email'}
					inputId="admin-login-username"
				>
					{#snippet control()}
						<input
							id="admin-login-username"
							type="text"
							autocomplete="username"
							autocapitalize="none"
							spellcheck="false"
							bind:value={username}
							required
						/>
					{/snippet}
				</EntityEditorFormField>
				<EntityEditorFormField label="Password" inputId="admin-login-password">
					{#snippet control()}
						<input
							id="admin-login-password"
							type="password"
							autocomplete={isSignup ? 'new-password' : 'current-password'}
							minlength={isSignup ? MIN_CONTRIBUTOR_PASSWORD_LENGTH : undefined}
							bind:value={password}
							required
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? loginErrorId : undefined}
						/>
					{/snippet}
				</EntityEditorFormField>
				{#if isSignup}
					<EntityEditorFormField label="Confirm password" inputId="admin-signup-confirm">
						{#snippet control()}
							<input
								id="admin-signup-confirm"
								type="password"
								autocomplete="new-password"
								minlength={MIN_CONTRIBUTOR_PASSWORD_LENGTH}
								bind:value={confirmPassword}
								required
							/>
						{/snippet}
					</EntityEditorFormField>
					<EntityEditorFormField label="Email (optional)" inputId="admin-signup-email">
						{#snippet control()}
							<input
								id="admin-signup-email"
								type="email"
								autocomplete="email"
								autocapitalize="none"
								spellcheck="false"
								bind:value={signupEmail}
							/>
						{/snippet}
					</EntityEditorFormField>
				{:else}
					<button
						type="button"
						class="forgot-password-link cursor-pointer self-start border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
						onclick={() => (showForgotPassword = true)}
					>
						Forgot password?
					</button>
				{/if}
			{/if}
			{#if turnstileEnabled && !showForgotPassword}
				{#key turnstileMountKey}
					<TurnstileWidget siteKey={turnstileSiteKey} bind:token={turnstileToken} />
				{/key}
			{/if}
			{#if error}
				<EntityEditorMessage variant="error" message={error} id={loginErrorId} />
			{/if}
			{#if !showForgotPassword}
				<EntityEditorSubmitButton
					type="submit"
					label={isSignup ? 'Create account' : 'Sign in'}
					savingLabel={isSignup ? 'Creating account…' : 'Signing in…'}
					saving={adminAuthStore.loading}
					disabled={turnstileEnabled && !turnstileToken}
				/>
				<p class="login-mode-toggle mx-0 mt-1 mb-0 text-center text-[0.8125rem]/[1.45]">
					{#if isSignup}
						Already have an account?
						<button
							type="button"
							class="login-mode-btn ml-1 cursor-pointer border-none p-0 font-semibold underline underline-offset-2"
							onclick={() => switchMode('signin')}
						>
							Sign in
						</button>
					{:else}
						No account yet?
						<button
							type="button"
							class="login-mode-btn ml-1 cursor-pointer border-none p-0 font-semibold underline underline-offset-2"
							onclick={() => switchMode('signup')}
						>
							Sign up
						</button>
					{/if}
				</p>
			{/if}
			{#if showForgotPassword}
				<div class="flex flex-col gap-2">
					{#if forgotPasswordSent}
						<EntityEditorMessage
							variant="success"
							message="If that account exists, check its email for a reset link."
						/>
						<button
							type="button"
							class="forgot-password-link cursor-pointer self-start border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
							onclick={() => {
								showForgotPassword = false;
								forgotPasswordSent = false;
								forgotLoginDraft = '';
							}}
						>
							Back to sign in
						</button>
					{:else}
						<EntityEditorFormField label="Username or email" inputId="forgot-password-login">
							{#snippet control()}
								<input
									id="forgot-password-login"
									type="text"
									autocomplete="username"
									bind:value={forgotLoginDraft}
									disabled={forgotPasswordSending}
								/>
							{/snippet}
						</EntityEditorFormField>
						{#if forgotPasswordError}
							<EntityEditorMessage variant="error" message={forgotPasswordError} />
						{/if}
						<div class="flex flex-wrap items-center gap-3">
							<EntityEditorSubmitButton
								label="Send reset link"
								savingLabel="Sending…"
								saving={forgotPasswordSending}
								disabled={!forgotLoginDraft.trim()}
								onclick={sendForgotPassword}
							/>
							<button
								type="button"
								class="forgot-password-link cursor-pointer self-start border-none p-0 text-[0.75rem] font-semibold underline underline-offset-2"
								onclick={() => (showForgotPassword = false)}
							>
								Cancel
							</button>
						</div>
					{/if}
				</div>
			{/if}
			{#if googleEnabled && !showForgotPassword}
				<div
					class="login-divider mx-0 my-1 flex items-center gap-2 text-[0.75rem] before:flex-1 before:content-[''] after:flex-1 after:content-['']"
					aria-hidden="true"
				>
					or
				</div>
				<button
					type="button"
					class="google-login-btn box-border flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-[0.875rem] font-semibold focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-60 [&:hover:not(:disabled)]:outline-offset-1"
					onclick={signInWithGoogle}
					disabled={googleLoading || adminAuthStore.loading}
				>
					<svg viewBox="0 0 48 48" width="16" height="16" aria-hidden="true">
						<path
							fill="#EA4335"
							d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
						/>
						<path
							fill="#4285F4"
							d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
						/>
						<path
							fill="#FBBC05"
							d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
						/>
						<path
							fill="#34A853"
							d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
						/>
					</svg>
					{googleLoading ? 'Redirecting…' : 'Continue with Google'}
				</button>
			{/if}
		</form>
		<p class="login-footer m-0 px-4 pt-3 pb-4 text-center text-[0.8125rem]/[1.5]">
			Need editor access?
			<a
				href={MESSENGER_MAINTAIN_TARGET}
				target="_blank"
				rel="noopener noreferrer external"
				class="login-footer-link ml-1 inline-flex items-center gap-1.5 font-semibold no-underline [&:focus-visible]:underline [&:focus-visible]:underline-offset-2 [&:hover]:underline [&:hover]:underline-offset-2"
			>
				<CommunityBrandIcon brand="messenger" size={14} />
				Message maintainers
			</a>
		</p>
	</div>
</div>

<style>
	.login-overlay {
		background-color: rgba(8, 12, 22, 0.55);
	}
	.login-frame {
		background: var(--theme-surface, white);
		box-shadow: 0 18px 38px rgba(0, 0, 0, 0.3);
	}
	.login-header {
		border-bottom: 1px solid var(--theme-border, hsl(0, 0%, 92%));
	}
	.login-title {
		color: var(--theme-text, hsl(0, 0%, 15%));
	}
	.login-body :global(.entity-editor-submit) {
		width: 100%;
	}
	.login-lead {
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}
	.login-mode-toggle {
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}
	.login-mode-btn {
		background: none;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.login-mode-btn:hover,
	.login-mode-btn:focus-visible {
		color: var(--theme-accent-text, hsl(5, 53%, 24%));
	}
	.login-footer {
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 92%));
		color: var(--theme-text-2, hsl(0, 0%, 38%));
	}
	.login-footer-link {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.login-divider {
		color: var(--theme-text-muted, hsl(0, 0%, 55%));
	}
	.login-divider::before,
	.login-divider::after {
		border-top: 1px solid var(--theme-border, hsl(0, 0%, 90%));
	}
	.google-login-btn {
		border: 1px solid var(--theme-border, hsl(0, 0%, 82%));
		background: var(--theme-surface, white);
		color: var(--theme-text-2, hsl(0, 0%, 25%));
	}
	.google-login-btn:hover:not(:disabled),
	.google-login-btn:focus-visible {
		background: var(--theme-surface-2, hsl(0, 0%, 97%));
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
	}
	.forgot-password-link {
		background: none;
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}
</style>
