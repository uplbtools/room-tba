<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis";
  import { groupAction } from "@lib/planner-groups-api";
  import {
    friendsStore as friends,
    toastStore as toast,
  } from "@lib/store.svelte";
  import type { Membership } from "@lib/stores/friends-store.svelte";

  type Props = {
    membership: Membership;
    isOwner: boolean;
    name: string;
    onInvite: () => void;
    onPeople: () => void;
    onChange: () => Promise<void>;
  };
  const { membership, isOwner, name, onInvite, onPeople, onChange }: Props =
    $props();

  let menu = $state<HTMLElement | null>(null);
  let dialog = $state<HTMLDialogElement | null>(null);
  let draft = $state("");

  async function run(action: () => Promise<void>, failure: string) {
    menu?.hidePopover();
    try {
      await action();
    } catch {
      toast.show(failure, "error");
    }
  }

  const leave = () =>
    run(async () => {
      if (!confirm("Leave this group? Your schedule disappears from it."))
        return;
      await groupAction("leave", membership.code, { token: friends.token });
      friends.remove(membership.code);
      friends.open(null);
    }, "Couldn't leave the group.");

  const reset = () =>
    run(async () => {
      if (!confirm("Get a new link? The old link stops working for everyone."))
        return;
      const { code } = await groupAction("reset", membership.code, {
        token: friends.token,
      });
      friends.add({ ...membership, code });
      friends.remove(membership.code);
      friends.open(code);
      toast.show("New link ready. Share it with your group.", "success");
    }, "Couldn't reset the link.");

  const rename = () =>
    run(async () => {
      await groupAction("rename", membership.code, {
        token: friends.token,
        name: draft,
      });
      friends.add({ ...membership, groupName: draft.trim() });
      await onChange();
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

<div id="group-menu" popover bind:this={menu} class="menu">
  <button
    type="button"
    onclick={() => {
      menu?.hidePopover();
      onInvite();
    }}>Copy invite link</button
  >
  {#if isOwner}
    <button type="button" onclick={openRename}>Rename group</button>
    <button
      type="button"
      onclick={() => {
        menu?.hidePopover();
        onPeople();
      }}>Manage people</button
    >
    <button type="button" onclick={reset}>Get a new link</button>
  {/if}
  <button type="button" onclick={leave}>Leave group</button>
</div>

<dialog bind:this={dialog} class="rename" aria-labelledby="rename-title">
  <form
    onsubmit={(e) => {
      e.preventDefault();
      void rename();
    }}
  >
    <h2 id="rename-title">Rename group</h2>
    <input bind:value={draft} maxlength="40" required aria-label="Group name" />
    <div>
      <button type="button" onclick={() => dialog?.close()}>Cancel</button>
      <button type="submit" class="save">Save</button>
    </div>
  </form>
</dialog>

<style>
  .menu {
    position: fixed;
    inset: auto;
    top: 7.5rem;
    right: 1.25rem;
    margin: 0;
    min-width: 12rem;
    padding: 0.25rem;
    border: 1px solid var(--color-border);
    border-radius: 0.75rem;
    background: var(--color-elevated);
    box-shadow: var(--shadow-md);
  }

  @supports (position-anchor: --group-menu) {
    .menu {
      position-anchor: --group-menu;
      top: anchor(bottom);
      right: anchor(right);
    }
  }

  .menu button {
    display: block;
    width: 100%;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 0;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--color-ink);
    font-size: 0.9375rem;
    text-align: left;
    cursor: pointer;
  }

  .menu button:hover {
    background: var(--color-border);
  }

  .rename {
    width: min(22rem, calc(100% - 2rem));
    padding: 1rem;
    border: 0;
    border-radius: 1rem;
    background: var(--color-elevated);
    color: var(--color-ink);
    box-shadow: var(--shadow-lg);
  }

  .rename::backdrop {
    background: hsl(0 0% 0% / 0.35);
  }

  .rename h2 {
    margin: 0 0 0.75rem;
    font-size: 1.0625rem;
    font-weight: 600;
  }

  .rename input {
    box-sizing: border-box;
    width: 100%;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 1px solid var(--color-border-input);
    border-radius: 0.5rem;
    font-size: 1rem;
  }

  .rename div {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .rename button {
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--color-ink);
    font-size: 0.9375rem;
    cursor: pointer;
  }

  .rename .save {
    background: var(--theme-accent-fill, #7b1113);
    color: #fff;
    font-weight: 600;
  }
</style>
