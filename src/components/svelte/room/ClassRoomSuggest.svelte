<script lang="ts">
  import {
    getStoredProposalForEntity,
    submitEntityProposal,
  } from "@lib/proposals/client";
  import { classProposalLabel } from "@lib/proposals/class-room-proposal";
  import { adminAuthStore, toastStore } from "@lib/store.svelte";
  import type { ClassMapValue } from "@lib/types";

  interface Props {
    sectionClass: ClassMapValue;
    /** Placeholder only, so contributors type the room they actually know. */
    guessRoomCode?: string | null;
  }

  const { sectionClass, guessRoomCode = null }: Props = $props();

  let open = $state(false);
  let roomCode = $state("");
  let submitterName = $state("");
  let submitting = $state(false);
  let error = $state<string | null>(null);
  let justSent = $state(false);
  const sent = $derived(
    justSent || getStoredProposalForEntity("class", sectionClass.id) !== null,
  );

  const label = $derived(classProposalLabel(sectionClass));
  const inputId = $derived(`class-room-suggest-${sectionClass.id}`);

  function toggle() {
    open = !open;
    error = null;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    error = null;
    const result = await submitEntityProposal({
      entityType: "class",
      entityId: sectionClass.id,
      // The server pins the class's current version.
      baseVersion: 1,
      patch: { roomCode },
      submitterName:
        adminAuthStore.displayName ?? adminAuthStore.username ?? submitterName,
    });
    submitting = false;
    if (!result.ok) {
      error = result.error ?? "Couldn't send your suggestion.";
      return;
    }
    justSent = true;
    open = false;
    toastStore.show(`Thanks. An editor will check ${label}.`, "success");
  }
</script>

{#if sent}
  <p class="class-room-suggest__sent">Your room suggestion is waiting for review.</p>
{:else}
  <button
    type="button"
    class="class-room-suggest__toggle"
    aria-expanded={open}
    onclick={toggle}
  >
    Know where this class is?
  </button>
  {#if open}
    <form
      class="class-room-suggest__form"
      aria-label="Suggest a room for {label}"
      onsubmit={submit}
    >
      <label class="class-room-suggest__field" for={inputId}>
        <span>Room code</span>
        <input
          id={inputId}
          type="text"
          required
          maxlength="64"
          autocomplete="off"
          placeholder={guessRoomCode ? `e.g. ${guessRoomCode}` : "e.g. PSLH A"}
          bind:value={roomCode}
        />
      </label>
      {#if !adminAuthStore.isLoggedIn}
        <label class="class-room-suggest__field" for="{inputId}-name">
          <span>Your name</span>
          <input
            id="{inputId}-name"
            type="text"
            required
            maxlength="64"
            autocomplete="nickname"
            bind:value={submitterName}
          />
        </label>
      {/if}
      <p class="class-room-suggest__note">
        An editor checks it before it shows up for everyone.
      </p>
      {#if error}
        <p class="class-room-suggest__error" role="alert">{error}</p>
      {/if}
      <div class="class-room-suggest__actions">
        <button
          type="submit"
          class="class-room-suggest__submit"
          disabled={submitting}
        >
          {submitting ? "Sending" : "Send for review"}
        </button>
        <button
          type="button"
          class="class-room-suggest__cancel"
          onclick={() => (open = false)}
        >
          Cancel
        </button>
      </div>
    </form>
  {/if}
{/if}

<style>
  .class-room-suggest__toggle {
    margin-top: 0.25rem;
    border: none;
    background: none;
    padding: 0.25rem 0;
    min-height: 1.75rem;
    font-size: 0.6875rem;
    font-weight: 600;
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }

  .class-room-suggest__form {
    margin-top: 0.375rem;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .class-room-suggest__field {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    font-size: 0.6875rem;
    color: var(--theme-text-2, #555);
  }

  .class-room-suggest__field input {
    font: inherit;
    font-size: 0.8125rem;
    color: var(--theme-text, #222);
    background: var(--theme-surface, white);
    border: 1px solid var(--theme-border, hsl(0, 0%, 80%));
    border-radius: 0.375rem;
    padding: 0.375rem 0.5rem;
  }

  .class-room-suggest__note,
  .class-room-suggest__sent {
    margin: 0.25rem 0 0;
    font-size: 0.6875rem;
    color: var(--theme-text-2, #666);
  }

  .class-room-suggest__error {
    margin: 0;
    font-size: 0.6875rem;
    color: var(--theme-danger-text, hsl(0, 65%, 40%));
  }

  .class-room-suggest__actions {
    display: flex;
    gap: 0.5rem;
  }

  .class-room-suggest__submit,
  .class-room-suggest__cancel {
    border-radius: 999px;
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.3125rem 0.75rem;
    cursor: pointer;
  }

  .class-room-suggest__submit {
    border: 1px solid var(--theme-accent-text, hsl(5, 53%, 32%));
    background: var(--theme-accent-fill, hsl(5, 53%, 32%));
    color: white;
  }

  .class-room-suggest__submit:disabled {
    opacity: 0.6;
    cursor: progress;
  }

  .class-room-suggest__cancel {
    border: 1px solid var(--theme-border, hsl(0, 0%, 80%));
    background: var(--theme-surface, white);
    color: var(--theme-text-2, #555);
  }
</style>
