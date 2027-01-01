<script lang="ts">
  import { mapToolsStore } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** Places on one spot: no zoom can separate them, so pick from a list. */
</script>

<ul>
  {#each mapToolsStore.group?.places ?? [] as place (place.id)}
    <Row title={place.label} detail={place.kind}>
      {#snippet icon()}<DesignIcon name={place.icon} size={22} />{/snippet}
      {#snippet trailing()}
        <Button
          kind="soft"
          size="small"
          aria-label={`View ${place.label}`}
          onclick={() => {
            mapToolsStore.close();
            place.open();
          }}
        >
          View
        </Button>
      {/snippet}
    </Row>
  {/each}
</ul>
