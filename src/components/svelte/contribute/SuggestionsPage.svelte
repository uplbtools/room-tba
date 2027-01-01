<script lang="ts">
  import { onMount } from "svelte";
  import {
    loadApprovedProposals,
    loadOpenPendingProposals,
    withdrawEntityProposal,
  } from "@lib/proposals/client";
  import type { PendingProposalRow } from "@lib/proposals/pending-proposals";
  import { sentWhen } from "@lib/quick-suggest";
  import {
    adminAuthStore,
    editorChromeStore,
    mapToolsStore,
    toastStore,
  } from "@lib/store.svelte";
  import type { ProposalCreateType } from "@lib/proposals/client";
  import PlaceSheetTabs from "@ui/controls/PlaceSheetTabs.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** What this person sent: still being checked, or already on the map. */
  let { onclose }: { onclose: () => void } = $props();

  let open = $state<PendingProposalRow[] | null>(null);
  let approved = $state<PendingProposalRow[]>([]);
  let tab = $state("open");
  let failed = $state(false);
  let taking = $state<PendingProposalRow | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function load() {
    failed = false;
    try {
      [open, approved] = await Promise.all([
        loadOpenPendingProposals({ preferServer: adminAuthStore.isLoggedIn }),
        loadApprovedProposals(),
      ]);
    } catch {
      failed = true;
    }
  }
  onMount(load);

  const when = (row: PendingProposalRow) =>
    row.sentAt ? `, sent ${sentWhen(row.sentAt, new Date())}` : "";

  async function takeBack() {
    if (!taking) return;
    busy = true;
    error = null;
    try {
      const result = await withdrawEntityProposal({ proposalId: taking.id });
      if (!result.ok) {
        error = result.error ?? "Couldn’t take it back. Try again.";
        return;
      }
      toastStore.show("You took it back.", "success");
      taking = null;
      await load();
    } catch {
      error = "Couldn’t take it back. Check your connection and try again.";
    } finally {
      busy = false;
    }
  }

  const isNew = (row: PendingProposalRow) =>
    row.entityType.startsWith("create_");
  function change(row: PendingProposalRow) {
    mapToolsStore.close();
    editorChromeStore.openAdditionModal(row.entityType as ProposalCreateType);
  }
</script>

{#if taking}
  <PanelHeader title="Take this back?" detail={taking.entityLabel} {onclose} />
  <p>Editors won’t see it anymore. You can send it again any time.</p>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <div class="pair">
    <Button disabled={busy} onclick={() => void takeBack()}>Take it back</Button>
    <Button kind="secondary" onclick={() => (taking = null)}>Keep it</Button>
  </div>
{:else}
  <PanelHeader
    title="My suggestions"
    detail={open?.length || approved.length
      ? adminAuthStore.isLoggedIn
        ? "Saved to your account"
        : "Kept on this device until you sign in"
      : undefined}
    onback={() => mapToolsStore.show("contribute")}
    {onclose}
  />
  {#if failed}
    <Notice
      icon="offline"
      title="Couldn’t load your suggestions"
      detail="Check your connection, then try again."
    />
    <Button onclick={() => void load()}>
      {#snippet icon()}<DesignIcon name="retry" />{/snippet}
      Try again
    </Button>
  {:else if open === null}
    <p role="status">Loading your suggestions…</p>
  {:else if open.length + approved.length === 0}
    <div>
      <strong>Nothing here yet</strong>
      <p>See something wrong or missing? You can help in about a minute.</p>
    </div>
    <Button onclick={() => mapToolsStore.show("contribute")}>
      {#snippet icon()}<DesignIcon name="plus" />{/snippet}
      See ways to help
    </Button>
  {:else}
    <PlaceSheetTabs
      label="My suggestions"
      tabs={[
        {
          id: "open",
          label: open.length ? `In review, ${open.length}` : "In review",
        },
        { id: "approved", label: "Approved" },
      ]}
      active={tab}
      onselect={(id) => (tab = id)}
    />
    {#if tab === "open"}
      {#each open.filter((row) => row.status === "needs_changes") as row (row.id)}
        <article>
          <small>Needs changes</small>
          <strong>{row.entityLabel}</strong>
          {#if row.adminNote}<p class="said">Editor: “{row.adminNote}”</p>{/if}
          <div class="actions">
            {#if isNew(row)}
              <Button kind="soft" size="small" onclick={() => change(row)}>
                Send a new one
              </Button>
            {/if}
            <Button kind="soft" size="small" onclick={() => (taking = row)}>
              Take back
            </Button>
          </div>
        </article>
      {/each}
      <ul>
        {#each open.filter((row) => row.status !== "needs_changes") as row (row.id)}
          <Row
            title={row.entityLabel}
            detail={`Waiting for review${when(row)}`}
          >
            {#snippet trailing()}
              <Button
                kind="soft"
                size="small"
                aria-label={`Take back ${row.entityLabel}`}
                onclick={() => (taking = row)}
              >
                Take back
              </Button>
            {/snippet}
          </Row>
        {/each}
      </ul>
      {#if open.length === 0}<p>Nothing is waiting right now.</p>{/if}
    {:else if approved.length > 0}
      <ul>
        {#each approved as row (row.id)}
          <Row title={row.entityLabel} detail="On the map now. Thank you!">
            {#snippet icon()}<DesignIcon name="check" size={22} />{/snippet}
          </Row>
        {/each}
      </ul>
    {:else}
      <p>Once an editor approves one, it shows up here.</p>
    {/if}
  {/if}
{/if}

<style>
  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .error {
    color: var(--theme-danger-text, var(--theme-accent-text));
    font-weight: 600;
  }

  strong {
    display: block;
    font-weight: 600;
    line-height: 1.3;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  article {
    display: grid;
    gap: 0.125rem;
    padding: 0.75rem 0.875rem;
    border: 1px solid var(--theme-text-muted);
    border-radius: var(--radius-xl);
  }

  small {
    color: var(--theme-text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .said {
    color: var(--theme-text);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.375rem;
  }
</style>
