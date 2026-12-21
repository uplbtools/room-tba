<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import { timeAgo } from "@lib/planner/time-ago";
  import type { GroupMemberView } from "@lib/planner/group-view";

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

<dialog bind:this={dialog} class="sheet" aria-labelledby="group-people-title">
  <header class="sheet__head">
    <h2 id="group-people-title">{members.length} people</h2>
    <button
      type="button"
      class="sheet__close"
      onclick={() => dialog?.close()}
      aria-label="Close"
    >
      <X size={20} aria-hidden="true" />
    </button>
  </header>
  <ul class="sheet__list">
    {#each members as member (member.id)}
      {@const line = changedLine(member)}
      <li>
        <label class="sheet__row">
          <input
            type="checkbox"
            checked={!hidden.has(member.id)}
            onchange={(e) => onToggle(member.id, e.currentTarget.checked)}
          />
          <span class="sheet__text">
            <span class="sheet__name">{member.name}</span>
            {#if line}<span class="sheet__sub">{line}</span>{/if}
          </span>
        </label>
        {#if onRemove && !member.isOwner}
          <button
            type="button"
            class="sheet__remove"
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
    position: fixed;
    inset: auto 0 0 0;
    width: 100%;
    max-width: 26rem;
    max-height: 70dvh;
    margin: 0 auto;
    padding: 0;
    border: 0;
    border-radius: 1rem 1rem 0 0;
    background: var(--color-elevated);
    color: var(--color-ink);
    box-shadow: var(--shadow-lg);
  }

  .sheet::backdrop {
    background: hsl(0 0% 0% / 0.35);
  }

  .sheet__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.5rem 0.25rem 1rem;
  }

  .sheet__head h2 {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 600;
  }

  .sheet__close {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .sheet__list {
    margin: 0;
    padding: 0 0.5rem 1rem;
    list-style: none;
    overflow-y: auto;
  }

  .sheet__row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.25rem 0.5rem;
    cursor: pointer;
  }

  .sheet__row input {
    width: 1.25rem;
    height: 1.25rem;
    accent-color: var(--color-ink);
  }

  .sheet__remove {
    min-height: 2.75rem;
    margin-left: 2.5rem;
    padding: 0 0.5rem;
    border: 0;
    background: transparent;
    color: var(--color-bad);
    font-size: 0.875rem;
    text-decoration: underline;
    cursor: pointer;
  }

  .sheet__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .sheet__name {
    overflow-wrap: anywhere;
    font-size: 1rem;
  }

  .sheet__sub {
    font-size: 0.8125rem;
    color: var(--color-muted);
  }
</style>
