<script lang="ts">
  import DesignIcon from "./DesignIcon.svelte";
  import Button from "./ui/Button.svelte";
  import Card from "./ui/Card.svelte";
  import PanelHeader from "./ui/PanelHeader.svelte";
  import Row from "./ui/Row.svelte";

  type Props = {
    height?: number;
    ondismiss: () => void;
    /** Opens the full "How Room TBA works" tour. */
    onguide: () => void;
  };

  let { ondismiss, onguide, height = $bindable(0) }: Props = $props();

  const press = window.matchMedia("(hover: hover)").matches ? "Click" : "Tap";
  const TIPS = [
    {
      icon: "search",
      text: "Search a room, building or course, like CMSC\u00a012",
    },
    { icon: "pin", text: `${press} a pin for details and directions` },
    {
      icon: "planner",
      text: "Add your classes in the Planner to see them on the map",
    },
  ];
</script>

<!-- Non-modal on purpose: the map behind it stays fully usable. -->
<div class="map-card first-run-tips" bind:offsetHeight={height}>
  <Card aria-labelledby="first-run-tips-title">
    <PanelHeader
      title="Welcome to Room TBA"
      detail="You don’t need an account"
      titleId="first-run-tips-title"
    />
    <ul>
      {#each TIPS as tip (tip.text)}
        <Row title={tip.text} quiet>
          {#snippet icon()}<DesignIcon name={tip.icon} size={22} />{/snippet}
        </Row>
      {/each}
    </ul>
    <div class="actions">
      <Button onclick={ondismiss}>
        {#snippet icon()}<DesignIcon name="check" />{/snippet}
        Got it
      </Button>
      <Button kind="secondary" onclick={onguide}>
        {#snippet icon()}<DesignIcon name="info" />{/snippet}
        How it works
      </Button>
    </div>
  </Card>
</div>

<style>
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
</style>
