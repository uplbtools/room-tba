<script lang="ts">
	import { onMount } from 'svelte';
	import CommunityPlatformLink from '#lib/components/community/CommunityPlatformLink.svelte';
	import EntityEditorFormField from '#lib/components/editor/EntityEditorFormField.svelte';
	import EntityEditorMessage from '#lib/components/editor/EntityEditorMessage.svelte';
	import EntityEditorSubmitButton from '#lib/components/editor/EntityEditorSubmitButton.svelte';
	import { DISCORD_URL, MESSENGER_CONTRIBUTE_URL } from '#lib/constants/content/links/community.js';
	import {
		FEEDBACK_CATEGORIES,
		FEEDBACK_CONTACT_MAX,
		FEEDBACK_MESSAGE_MAX
	} from '#lib/constants/feedback.js';
	import {
		feedbackQueue,
		postFeedback,
		retryFeedback,
		saveFeedback
	} from '#lib/stores/feedback-queue.svelte.js';
	import { APP_VERSION_LABEL } from '#lib/constants/versioning/version.js';

	let category = $state('');
	let lastReport = '';
	let submissionId = '';
	let message = $state('');
	let contact = $state('');
	let sending = $state(false);
	let error = $state<string | null>(null);
	let sent = $state(false);

	let screen = $state<string | null>(null);
	let viewport = $state('');

	onMount(() => {
		screen = window.location.pathname;
		viewport = `${window.innerWidth}x${window.innerHeight}`;
	});

	const canSend = $derived(category !== '' && message.trim().length > 0);
	const remaining = $derived(FEEDBACK_MESSAGE_MAX - message.length);

	function resetForm() {
		lastReport = category = message = contact = '';
		sent = feedbackQueue.delivered = false;
	}

	function cancel() {
		try {
			saveFeedback('');
		} catch {
			error = 'Could not cancel feedback on this device.';
		}
	}

	async function submit(event: Event) {
		event.preventDefault();
		if (!canSend || sending) return;
		sending = true;
		error = null;
		const wasOnline = navigator.onLine;
		try {
			const report = {
				category,
				message,
				contact,
				screen,
				viewport,
				appVersion: APP_VERSION_LABEL
			};
			const key = JSON.stringify(report);
			if (key !== lastReport) {
				submissionId = crypto.randomUUID();
				lastReport = key;
			}
			const body = JSON.stringify({ ...report, submissionId, wasOnline });
			if (!wasOnline) {
				saveFeedback(body);
				return;
			}

			const res = await postFeedback(body);
			const data = await res.json().catch(() => ({}) as { error?: string });
			if (!res.ok) {
				// Leave `message` alone — retyping lost feedback is how feedback dies.
				error = data.error ?? "Couldn't send your message. Try again.";
				return;
			}
			sent = true;
		} catch {
			error = wasOnline
				? 'Network error. Your message is still here, so try again.'
				: 'Could not queue feedback on this device. Your message is still here.';
		} finally {
			sending = false;
		}
	}
</script>

<div class="feedback-panel">
	{#if feedbackQueue.body}
		<p role="status">
			Feedback queued on this device. It will send when Room TBA is open and online.
		</p>
		{#if feedbackQueue.failed}
			<button
				class="feedback-panel__again"
				type="button"
				onclick={retryFeedback}
				disabled={feedbackQueue.sending}>Retry now</button
			>
		{/if}
		<button
			class="feedback-panel__again"
			type="button"
			onclick={cancel}
			disabled={feedbackQueue.sending}>Cancel queued feedback</button
		>
		{#if error}<EntityEditorMessage variant="error" message={error} />{/if}
	{:else if sent || feedbackQueue.delivered}
		<EntityEditorMessage variant="success" message="Thanks, the team reads every message." />
		<button class="feedback-panel__again" type="button" onclick={resetForm}> Send another </button>
	{:else}
		<form class="entity-editor-form feedback-panel__form" onsubmit={submit}>
			<EntityEditorFormField label="Category" inputId="feedback-category">
				{#snippet control()}
					<select
						id="feedback-category"
						required
						value={category}
						onchange={(event) => (category = event.currentTarget.value)}
						disabled={sending}
					>
						<option value="">Choose a category</option>
						{#each FEEDBACK_CATEGORIES as option (option)}
							<option value={option}>{option}</option>
						{/each}
					</select>
				{/snippet}
			</EntityEditorFormField>
			<EntityEditorFormField
				label="Your message"
				inputId="feedback-message"
				hint="A wrong room, a bug or an idea."
			>
				{#snippet control()}
					<textarea
						id="feedback-message"
						bind:value={message}
						rows="4"
						maxlength={FEEDBACK_MESSAGE_MAX}
						disabled={sending}
						placeholder="What happened, or what would help?"></textarea>
				{/snippet}
			</EntityEditorFormField>

			<EntityEditorFormField
				label="Contact (optional)"
				inputId="feedback-contact"
				hint="Name or handle, only if you want a reply."
			>
				{#snippet control()}
					<input
						id="feedback-contact"
						type="text"
						bind:value={contact}
						maxlength={FEEDBACK_CONTACT_MAX}
						disabled={sending}
						autocomplete="off"
						placeholder="e.g. @juandelacruz"
					/>
				{/snippet}
			</EntityEditorFormField>

			<p class="feedback-panel__attached">
				Your message includes the screen you're on ({screen ?? 'unknown'}), viewport ({viewport}),
				the app version {APP_VERSION_LABEL}, and whether you're online when you send. No email is
				required, and your IP address isn't stored with the report.
			</p>

			{#if error}
				<EntityEditorMessage variant="error" message={error} />
			{/if}

			<div class="feedback-panel__actions">
				<EntityEditorSubmitButton
					type="submit"
					label="Send feedback"
					savingLabel="Sending…"
					saving={sending}
					disabled={!canSend}
				/>
				{#if remaining <= 200}
					<span class="feedback-panel__count">{remaining} left</span>
				{/if}
			</div>
		</form>
	{/if}

	<p class="feedback-panel__talk">
		Prefer a conversation?
		<CommunityPlatformLink brand="messenger" href={MESSENGER_CONTRIBUTE_URL} label="Messenger" />
		<CommunityPlatformLink brand="discord" href={DISCORD_URL} label="Discord" />
	</p>
</div>

<style>
	.feedback-panel {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
	}

	.feedback-panel__form {
		gap: 0.5rem;
	}

	.feedback-panel__attached {
		margin: 0;
		font-size: 0.6875rem;
		line-height: 1.4;
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.feedback-panel__actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.feedback-panel__count {
		font-size: 0.6875rem;
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	/* The shared editor submit is deliberately compact; feedback is a one-off
     touch target on a phone, so bring it up to the 2.75rem rule. */
	.feedback-panel :global(.entity-editor-submit) {
		min-height: 2.75rem;
		padding-inline: 0.875rem;
		font-size: 0.8125rem;
	}

	.feedback-panel__again {
		align-self: flex-start;
		min-height: 2.75rem;
		padding: 0 0.875rem;
		border: 1px solid var(--theme-border, hsl(0, 0%, 85%));
		border-radius: 0.5rem;
		background: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		font: inherit;
		font-size: 0.8125rem;
		font-weight: 700;
		cursor: pointer;
	}

	.feedback-panel__again:focus-visible {
		outline: 2px solid var(--theme-accent-text, hsl(5, 53%, 32%));
		outline-offset: 1px;
	}

	.feedback-panel__talk {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		font-size: 0.75rem;
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.feedback-panel__talk :global(.community-platform-link) {
		min-height: 2.75rem;
		display: inline-flex;
		align-items: center;
	}
</style>
