<script lang="ts">
  import { onDestroy, tick } from "svelte";
  import { copyTextToClipboard } from "@lib/clipboard";
  import { getAppData } from "@lib/context";
  import { directionsTo } from "@lib/directions-to";
  import { droppedPinStore, formatPinCoords } from "@lib/dropped-pin.svelte";
  import { nameOfSpot } from "@lib/nearby";
  import { getTransitMapPath } from "@lib/route-links";
  import {
    additionProposalStore,
    directionsStore,
    editorChromeStore,
    sidePanelStore,
    toastStore,
  } from "@lib/store.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import Row from "@ui/ui/Row.svelte";

  /** What pressing and holding an empty spot opens: what you can do there. */
  const appData = getAppData();
  const at = $derived(droppedPinStore.at);
  const coords = $derived(at ? formatPinCoords(at) : "");
  const near = $derived(at && nameOfSpot(appData(), at, 250));

  // The pin belongs to this sheet: closing or replacing the sheet lifts it.
  onDestroy(() => droppedPinStore.clear());

  function pin() {
    if (!at) return null;
    return {
      lat: at.lat,
      lng: at.lng,
      label: near ? `Near ${near}` : "Dropped pin",
      dropped: true,
    };
  }

  function directionsHere() {
    const target = pin();
    if (!target) return;
    // Directions takes over the sheet; this one (and its pin) step aside.
    sidePanelStore.closePanel();
    void directionsTo(target);
  }

  function directionsFromHere() {
    const target = pin();
    if (!target) return;
    sidePanelStore.closePanel();
    directionsStore.openFrom(target);
  }

  async function copyCoordinates() {
    try {
      await copyTextToClipboard(coords);
      toastStore.show(`Copied ${coords}.`, "success");
    } catch {
      toastStore.show("Couldn’t copy the coordinates.", "error");
    }
  }

  async function addMissingPlace() {
    if (!at) return;
    const spot = { lat: at.lat, lon: at.lng };
    editorChromeStore.openAdditionModal();
    // After the form mounts: it restores any saved draft (and its pin) on
    // mount, and this spot is the one the user just pointed at.
    await tick();
    additionProposalStore.setDraftPin(spot);
  }
</script>

{#if at}
  <section aria-label="Dropped pin">
    <PanelHeader
      title="Dropped pin"
      detail={near ? `Near ${near}. ${coords}` : coords}
      onclose={sidePanelStore.closePanel}
    />
    <div class="main">
      <Button onclick={directionsHere}>
        {#snippet icon()}<DesignIcon name="directions" />{/snippet}
        Directions here
      </Button>
      <Button kind="secondary" onclick={directionsFromHere}>
        {#snippet icon()}<DesignIcon name="flag" />{/snippet}
        From here
      </Button>
    </div>
    <ul data-sheet-peek-end>
      <Row title="Printable jeep map">
        {#snippet icon()}<DesignIcon name="map-line" size={22} />{/snippet}
        {#snippet trailing()}
          <Button
            kind="soft"
            size="small"
            href={getTransitMapPath({ lat: at.lat, lon: at.lng })}
            target="_blank"
            aria-label="Open printable jeep map"
          >
            Open
          </Button>
        {/snippet}
      </Row>
      <Row title="Something missing here?" detail="Add a place to the map">
        {#snippet icon()}<DesignIcon name="plus" size={22} />{/snippet}
        {#snippet trailing()}
          <Button
            kind="soft"
            size="small"
            aria-label="Add a missing place here"
            onclick={addMissingPlace}
          >
            Add
          </Button>
        {/snippet}
      </Row>
      <Row title="Copy coordinates">
        {#snippet icon()}<DesignIcon name="copy" size={22} />{/snippet}
        {#snippet trailing()}
          <Button
            kind="soft"
            size="small"
            aria-label="Copy coordinates"
            onclick={copyCoordinates}
          >
            Copy
          </Button>
        {/snippet}
      </Row>
    </ul>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: 0.75rem;
  }

  .main {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.5rem;
  }
</style>
