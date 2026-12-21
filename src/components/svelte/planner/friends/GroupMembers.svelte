<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import Plus from "@lucide/svelte/icons/plus";
  import type { GroupMemberView } from "@lib/planner/group-view";

  type Props = {
    members: GroupMemberView[];
    hidden: Set<number>;
    onToggle: (id: number, on: boolean) => void;
    onInvite: () => void;
    onMore: () => void;
    soloInvite: boolean;
  };
  const { members, hidden, onToggle, onInvite, onMore, soloInvite }: Props =
    $props();

  const DAY_MS = 24 * 60 * 60 * 1000;
  const recent = (m: GroupMemberView) =>
    !!m.changedAt && Date.now() - new Date(m.changedAt).getTime() < DAY_MS;
  const SHOWN = 5;
  const collapsed = $derived(members.length > 7);
  const strip = $derived(collapsed ? members.slice(0, SHOWN) : members);
  const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?";
  const short = (name: string) =>
    name.length > 12 ? `${name.slice(0, 11)}…` : name;
</script>

<ul class="members" aria-label="People in this group">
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
        <span class="chip__pill">
          <span class="chip__initial" aria-hidden="true"
            >{initial(member.name)}</span
          >
          <span class="chip__name">{short(member.name)}</span>
          {#if on}<Check size={14} aria-hidden="true" />{/if}
          {#if recent(member)}
            <span
              class="chip__dot"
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
        <span class="chip__pill">
          <span class="chip__name">+{members.length - SHOWN}</span>
        </span>
        <span class="sr-only">Show all {members.length} people</span>
      </button>
    </li>
  {/if}
  <li>
    <button
      type="button"
      class={["chip", soloInvite && "chip--primary"]}
      onclick={onInvite}
    >
      <span class="chip__pill">
        <Plus size={16} aria-hidden="true" />
        <span class="chip__name">Invite</span>
      </span>
    </button>
  </li>
</ul>

<style>
  .members {
    display: flex;
    align-items: center;
    column-gap: 0.5rem;
    min-height: 3.25rem;
    margin: 0;
    padding: 0.25rem 0.75rem;
    list-style: none;
    flex-wrap: wrap;
  }

  .chip {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    cursor: pointer;
  }

  .chip__pill {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    height: 2.25rem;
    padding: 0 0.625rem 0 0.25rem;
    border: 1px solid var(--color-border-input);
    border-radius: 999px;
    background: var(--color-elevated);
    color: var(--color-ink);
    font-size: 0.875rem;
    white-space: nowrap;
  }

  .chip[data-on="false"] .chip__pill {
    background: transparent;
    color: var(--color-muted);
  }

  .chip__dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 999px;
    background: var(--theme-accent-fill, #7b1113);
  }

  .chip__initial {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 999px;
    background: var(--color-border);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  .chip:has(:focus-visible),
  .chip:focus-visible {
    outline: 2px solid var(--color-ink);
    outline-offset: 2px;
    border-radius: 999px;
  }

  button.chip .chip__pill {
    padding-left: 0.625rem;
  }

  .chip--primary .chip__pill {
    border-color: var(--theme-accent-fill, #7b1113);
    background: var(--theme-accent-fill, #7b1113);
    color: #fff;
    font-weight: 600;
  }
</style>
