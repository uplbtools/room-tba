<script lang="ts">
  import { classProposalLabel } from "@lib/proposals/class-room-proposal";
  import { getStoredProposalForEntity } from "@lib/proposals/client";
  import { mapToolsStore } from "@lib/store.svelte";
  import { suggest } from "@lib/suggest";
  import type { ClassMapValue } from "@lib/types";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";

  interface Props {
    sectionClass: ClassMapValue;
    /** Placeholder only, so contributors type the room they actually know. */
    guessRoomCode?: string | null;
  }

  const { sectionClass, guessRoomCode = null }: Props = $props();

  // Looked up again whenever the form closes: it may just have been sent.
  const sent = $derived(
    !mapToolsStore.open &&
      getStoredProposalForEntity("class", sectionClass.id) !== null,
  );
</script>

{#if sent}
  <p>Your room suggestion is waiting for review.</p>
{:else}
  <Button
    kind="secondary"
    onclick={() =>
      suggest({
        kind: "class-room",
        entityType: "class",
        id: sectionClass.id,
        // The server pins the class's current version.
        version: 1,
        name: classProposalLabel(sectionClass),
        guess: guessRoomCode,
      })}
  >
    {#snippet icon()}<DesignIcon name="edit" />{/snippet}
    Suggest a room
  </Button>
{/if}

<style>
  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }
</style>
