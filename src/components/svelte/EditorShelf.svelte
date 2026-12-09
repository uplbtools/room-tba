<script lang="ts">
  import CalendarPlus from "@lucide/svelte/icons/calendar-plus";
  import ClipboardCheck from "@lucide/svelte/icons/clipboard-check";
  import LogOut from "@lucide/svelte/icons/log-out";
  import MapPinPlus from "@lucide/svelte/icons/map-pin-plus";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Settings from "@lucide/svelte/icons/settings";
  import ShieldCheck from "@lucide/svelte/icons/shield-check";
  import Users from "@lucide/svelte/icons/users";
  import Avatar from "@ui/Avatar.svelte";
  import SettingsRow from "@ui/modal/SettingsRow.svelte";
  import SettingsSection from "@ui/modal/SettingsSection.svelte";
  import {
    adminAuthStore,
    editorChromeStore,
    eventPlacementStore,
    mapEditStore,
    proposalsStore,
    sidePanelStore,
    toastStore,
  } from "@lib/store.svelte";
  import { beginEventPlacement } from "@lib/event-placement";

  type Props = {
    onclose?: () => void;
  };

  let { onclose }: Props = $props();

  const uid = $props.id();
  const modeLabelId = `${uid}-mode-label`;
  const modeHintId = `${uid}-mode-hint`;

  const adminLabel = $derived(
    adminAuthStore.displayName ?? adminAuthStore.username ?? "editor",
  );
  const roleLabel = $derived(
    adminAuthStore.role === "admin"
      ? "Admin"
      : adminAuthStore.role === "editor"
        ? "Editor"
        : "Contributor",
  );
  const placingEvent = $derived(
    eventPlacementStore.active || eventPlacementStore.creating,
  );

  function toggleMapEditMode() {
    mapEditStore.toggle();
    onclose?.();
  }

  function handleAddEvent() {
    if (!beginEventPlacement({ propose: false })) return;
    onclose?.();
    toastStore.show("Click the map to place the new event.", "info");
  }

  function handleAddToMap() {
    onclose?.();
    editorChromeStore.openAdditionModal();
  }

  async function handleLogout() {
    editorChromeStore.closeAdditionModal();
    mapEditStore.close();
    onclose?.();
    await adminAuthStore.logout();
    toastStore.show("You're signed out.", "info");
  }

  function handleAccountSettings() {
    onclose?.();
    adminAuthStore.openAccountSettings();
  }

  function handleManageUsers() {
    onclose?.();
    adminAuthStore.openManageUsers();
  }

  function handleReviewQueue() {
    onclose?.();
    sidePanelStore.openPanel({ type: "admin-suggestions" });
    sidePanelStore.expand();
  }

  function addEventLabel() {
    if (eventPlacementStore.creating) return "Creating event…";
    if (eventPlacementStore.active) return "Choose event location";
    return "Add event";
  }
</script>

<section class="editor-shelf" aria-label="Editor controls">
  <div class="editor-shelf__identity">
    <Avatar
      name={adminLabel}
      colorKey={adminAuthStore.username ?? adminLabel}
      size={36}
    />
    <div class="editor-shelf__identity-copy">
      <strong class="editor-shelf__name">{adminLabel}</strong>
      <span class="editor-shelf__role">
        <ShieldCheck size={14} aria-hidden="true" />
        Signed in as {roleLabel.toLowerCase()}
      </span>
    </div>
  </div>

  {#if adminAuthStore.canPublish}
    <SettingsSection variant="list" title="Map editing">
      <button
        type="button"
        class="editor-shelf-action editor-shelf__mode"
        class:active={mapEditStore.enabled}
        aria-pressed={mapEditStore.enabled}
        aria-labelledby={modeLabelId}
        aria-describedby={modeHintId}
        onclick={toggleMapEditMode}
      >
        <span class="editor-shelf__mode-icon" aria-hidden="true">
          <Pencil size={22} aria-hidden="true" />
        </span>
        <span class="editor-shelf__mode-text">
          <span id={modeLabelId} class="editor-shelf__mode-label">
            {mapEditStore.enabled ? "Turn off map edit" : "Turn on map edit"}
          </span>
          <span id={modeHintId} class="editor-shelf__mode-hint">
            {mapEditStore.enabled
              ? "Editing is on — tap to return to browsing"
              : "Move pins and edit buildings, rooms, and places"}
          </span>
        </span>
        <span class="editor-shelf__mode-pill" aria-hidden="true">
          {mapEditStore.enabled ? "On" : "Off"}
        </span>
      </button>

      <SettingsRow
        class="editor-shelf-action"
        icon={MapPinPlus}
        label="Add to map…"
        chevron
        onclick={handleAddToMap}
      />

      <SettingsRow
        class="editor-shelf-action"
        icon={CalendarPlus}
        label={addEventLabel()}
        disabled={placingEvent}
        onclick={handleAddEvent}
      />
    </SettingsSection>
  {/if}

  <SettingsSection
    variant="list"
    title={adminAuthStore.canReview ? "Review & account" : "Account"}
  >
    {#if adminAuthStore.canReview}
      <SettingsRow
        class="editor-shelf-action"
        icon={ClipboardCheck}
        label="Review suggested edits"
        badge={proposalsStore.pendingCount}
        chevron
        onclick={handleReviewQueue}
      />
    {/if}

    {#if adminAuthStore.role === "admin"}
      <SettingsRow
        class="editor-shelf-action"
        icon={Users}
        label="Manage users"
        chevron
        onclick={handleManageUsers}
      />
    {/if}

    <SettingsRow
      class="editor-shelf-action"
      icon={Settings}
      label="Account settings"
      chevron
      onclick={handleAccountSettings}
    />
  </SettingsSection>

  <div class="editor-shelf__footer">
    <SettingsRow
      class="editor-shelf-action"
      icon={LogOut}
      label="Sign out"
      danger
      onclick={handleLogout}
    />
  </div>
</section>

<style>
  .editor-shelf {
    display: flex;
    flex-direction: column;
    min-width: 0;
    width: 100%;
  }

  .editor-shelf__identity {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    padding: 0.25rem 1rem 0.875rem;
    border-bottom: 1px solid var(--theme-border, #ead9d7);
  }

  .editor-shelf__identity-copy {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    flex: 1 1 auto;
  }

  .editor-shelf__name {
    overflow: hidden;
    color: var(--theme-text, #2e2524);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .editor-shelf__role {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--theme-green-text, #1a7440);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .editor-shelf__mode {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 1rem;
    width: 100%;
    min-height: 4.5rem;
    margin: 0;
    padding: 0.5rem 1rem;
    border: 0;
    background: transparent;
    color: var(--theme-text, #2e2524);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.15s ease;
  }

  @media (hover: hover) {
    .editor-shelf__mode:hover {
      background: var(--theme-accent-soft, hsl(5, 25%, 96%));
    }

    .editor-shelf__mode.active:hover {
      background: var(--theme-green-soft, hsl(150, 45%, 92%));
    }
  }

  .editor-shelf__mode:active {
    background: var(--theme-accent-soft, hsl(5, 25%, 94%));
  }

  .editor-shelf__mode:focus-visible {
    outline: 2px solid var(--theme-accent-text, hsl(345, 75%, 31%));
    outline-offset: -2px;
  }

  .editor-shelf__mode.active {
    background: var(--theme-green-soft, hsl(150, 45%, 95%));
  }

  .editor-shelf__mode-icon {
    display: inline-flex;
    flex: 0 0 1.5rem;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    margin-right: 0.5rem;
    color: var(--theme-text-2, #474747);
  }

  .editor-shelf__mode.active .editor-shelf__mode-icon {
    color: var(--theme-green-text, #1a7440);
  }

  .editor-shelf__mode-text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
  }

  .editor-shelf__mode-label {
    font-size: 1rem;
    font-weight: 500;
    line-height: 1.5;
  }

  .editor-shelf__mode-hint {
    color: var(--theme-text-2, #474747);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .editor-shelf__mode-pill {
    flex-shrink: 0;
    min-width: 2.5rem;
    padding: 0.25rem 0.625rem;
    border: 1px solid var(--theme-border-strong, hsl(0, 0%, 60%));
    border-radius: 999px;
    background: var(--theme-surface-2, hsl(0, 0%, 96%));
    color: var(--theme-text-2, #474747);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
  }

  .editor-shelf__mode.active .editor-shelf__mode-pill {
    border-color: var(--theme-green-border, hsl(150, 40%, 72%));
    background: var(--theme-green-soft, hsl(150, 45%, 94%));
    color: var(--theme-green-text, #1a7440);
  }

  .editor-shelf__footer {
    margin-top: 0.25rem;
    padding-top: 0.25rem;
    border-top: 1px solid var(--theme-border, #ead9d7);
  }
</style>
