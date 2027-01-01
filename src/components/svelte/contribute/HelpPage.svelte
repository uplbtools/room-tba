<script lang="ts">
  import { onMount } from "svelte";
  import { getAppData } from "@lib/context";
  import { openMapFilter } from "@lib/map-filters";
  import { loadOpenPendingProposals } from "@lib/proposals/client";
  import { helpWanted } from "@lib/quick-suggest";
  import {
    adminAuthStore,
    contributeStore,
    editorChromeStore,
    mapToolsStore,
  } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";

  const appData = getAppData();
  const wanted = $derived(helpWanted(appData()));

  function add(kind: "create_place" | "create_room" | "create_organization") {
    mapToolsStore.close();
    editorChromeStore.openAdditionModal(kind);
  }

  const WAYS = [
    { label: "Add a place", icon: "pin", go: () => add("create_place") },
    { label: "Fix a place", icon: "edit", go: () => mapToolsStore.show("fix") },
    {
      label: "Add a photo",
      icon: "image",
      go: () => mapToolsStore.show("photo-of"),
    },
    {
      label: "Report a jeep",
      icon: "jeepney",
      go: () => openMapFilter("jeepney"),
    },
    { label: "Add a room", icon: "class", go: () => add("create_room") },
    {
      label: "Add your org",
      icon: "organization",
      go: () => add("create_organization"),
    },
  ];

  let waiting = $state<string | null>(null);
  onMount(async () => {
    const rows = await loadOpenPendingProposals({
      preferServer: adminAuthStore.isLoggedIn,
    }).catch(() => []);
    const changes = rows.filter((row) => row.status === "needs_changes").length;
    waiting =
      [
        rows.length > changes && `${rows.length - changes} waiting`,
        changes && `${changes} needs changes`,
      ]
        .filter(Boolean)
        .join(", ") || "Nothing sent yet";
  });
</script>

<div class="ways">
  {#each WAYS as way (way.label)}
    <button type="button" onclick={way.go}>
      <DesignIcon name={way.icon} size={22} />
      {way.label}
    </button>
  {/each}
</div>
{#if wanted.length > 0}
  <section aria-labelledby="help-wanted">
    <h3 id="help-wanted">Needs your help</h3>
    <ul>
      {#each wanted as { missing, icon: name, target } (target.kind)}
        <Row title={target.name} detail={missing}>
          {#snippet icon()}<DesignIcon {name} size={22} />{/snippet}
          {#snippet trailing()}
            <Button
              kind="soft"
              size="small"
              aria-label={`Add to ${target.name}`}
              onclick={() => {
                contributeStore.target = target;
                contributeStore.fromHub = true;
                mapToolsStore.show("suggest");
              }}
            >
              Add
            </Button>
          {/snippet}
        </Row>
      {/each}
    </ul>
  </section>
{/if}
<ul>
  <Row title="My suggestions" detail={waiting ?? "Checking…"}>
    {#snippet icon()}<DesignIcon name="list" size={22} />{/snippet}
    {#snippet trailing()}
      <Button
        kind="soft"
        size="small"
        aria-label="See my suggestions"
        onclick={() => mapToolsStore.show("suggestions")}
      >
        See
      </Button>
    {/snippet}
  </Row>
</ul>

<style>
  .ways {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
  }

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    box-sizing: border-box;
    min-height: 4.125rem;
    padding: 0.625rem 0.25rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    cursor: pointer;
  }

  button > :global(:first-child) {
    color: var(--theme-accent-text);
  }

  button:hover {
    background: var(--theme-soft);
  }

  button:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  h3 {
    font-weight: 600;
    line-height: 1.3;
  }
</style>
